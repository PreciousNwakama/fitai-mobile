import { chatFailureDiagnostic, chatSendFailure } from "../utils/chatSendError";
import type { DirectMessage, DirectMessageInput, DirectMessagePage, DirectThread, MessageChange, MessageCursor, ThreadUserState } from "../services/MessagingService";

export type SendProgress = { stage: "preparation" | "upload" | "insertion"; progress?: number; item?: number; total?: number };
export type PendingMessage = DirectMessageInput & { forwardSource?: { threadId: string; messageId: string }; clientMessageId: string; createdAt: string; mediaLocalUri?: string; localAttachments?: {type:"image"|"video"|"file";uri:string}[]; status: "pending" | "sending" | "failed"; transfer?: SendProgress; failure?: ReturnType<typeof chatSendFailure>; diagnostic?:ReturnType<typeof chatFailureDiagnostic> };
export type ConversationSnapshot = { accessRevoked?: boolean; messages: DirectMessage[]; pending: PendingMessage[]; state?: ThreadUserState; loading: boolean; loadingOlder: boolean; hasMore: boolean; offline: boolean; failure?: ReturnType<typeof chatSendFailure>; error?: "load" | "older" | "sync" | "storage" | "read"; revision: number };
export type ConversationDependencies = {
  authorize?(): Promise<{visibleFrom?: string|null}>;
  storage: { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void> };
  page(thread: string, user: string, before?: MessageCursor): Promise<DirectMessagePage>;
  state(thread: string, user: string): Promise<ThreadUserState>;
  read(thread: string, user: string): Promise<void>;
  publish?(snapshot: ConversationSnapshot): Promise<void>;
  prepare?(message: PendingMessage, onProgress: (value: SendProgress) => void, signal: AbortSignal): Promise<PendingMessage>;
  send(message: PendingMessage, onProgress?: (value: SendProgress) => void, signal?: AbortSignal): Promise<DirectMessage>;
  subscribe(thread: string, user: string, change: (change: MessageChange) => void, state: () => void, connection: (connected: boolean) => void): () => void;
  stage?(message: PendingMessage): Promise<PendingMessage>;
  release?(message: PendingMessage): Promise<void>;
  locate?(thread: string, user: string, id: string): Promise<DirectMessage | undefined>;
};

export function compareTimestamps(a: string, b: string) {
  // Postgres timestamps may contain microseconds. Preserve that precision rather
  // than converting to Date's millisecond precision at page boundaries.
  const stamp = (value: string) => value.replace(/(?:\+00:00|Z)$/, "Z").replace(/(\.\d+)?Z$/, (_, fraction: string | undefined) => `.${(fraction?.slice(1) ?? "").padEnd(6, "0")}Z`);
  return stamp(a).localeCompare(stamp(b));
}
export function compareMessages(a: Pick<DirectMessage, "createdAt" | "id">, b: Pick<DirectMessage, "createdAt" | "id">) {
  return compareTimestamps(a.createdAt, b.createdAt) || a.id.localeCompare(b.id);
}

// A recall is a tombstone even when an older cache/event still carries payload.
export function concealRecalledMessage<T extends { recalledAt?: string; recalled?: boolean }>(message: T): T {
  if (!message.recalledAt && !message.recalled) return message;
  return { ...message, content: "", text: "", textKey: undefined, mediaUrl: undefined,
    mediaType: undefined, attachments: undefined, location: undefined, voiceUri: undefined,
    storyReplyId: undefined, sharedPostId: undefined, sharedPost: undefined, replyToId: undefined };
}

export class ReliableConversation {
  private snapshot: ConversationSnapshot = { messages: [], pending: [], loading: true, loadingOlder: false, hasMore: false, offline: false, revision: 0 };
  private listeners = new Set<() => void>();
  private active = true;
  private visibleFrom?:string|null;
  private revoking?:Promise<void>;
  private unsubscribe: () => void = () => undefined;
  private writing: Promise<void> = Promise.resolve();
  private syncing?: Promise<void>;
  private sending?: Promise<void>;
  private transfers = new Map<string, AbortController>();
  private syncAgain = false;
  private events = new Map<string, MessageChange>();
  private connected = false;
  private syncEpoch = 0;
  private reading = false;
  private readAgain = false;
  private readAttempts = 0;
  private readRetry?: ReturnType<typeof setTimeout>;
  private hydration: Promise<void>;
  private hydrated!: () => void;
  readonly cacheKey: string;
  readonly outboxKey: string;
  private cacheWriting: Promise<void> = Promise.resolve();
  private outboxReady = false;
  private legacyRead = false;

  constructor(readonly thread: string, readonly user: string, private deps: ConversationDependencies) {
    this.outboxKey = `peefit:chat-outbox:v2:${user}:${thread}`;
    this.cacheKey = `peefit:chat:v1:${user}:${thread}`;
    this.hydration = new Promise(resolve => { this.hydrated = resolve; });
  }
  getSnapshot = () => this.snapshot;
  listen = (listener: () => void) => { this.listeners.add(listener); return () => this.listeners.delete(listener); };
  private update(patch: Partial<ConversationSnapshot>) {
    if (!this.active) return;
    const tombstones = new Map(this.snapshot.messages.filter(message => message.recalledAt).map(message => [message.id, message]));
    this.snapshot = { ...this.snapshot, ...patch, ...(patch.messages ? {messages:patch.messages.map(message => concealRecalledMessage(!message.recalledAt && tombstones.has(message.id) ? tombstones.get(message.id)! : message))} : {}), revision: this.snapshot.revision + 1 };
    this.listeners.forEach(listener => listener());
  }
  private persist() {
    const record = JSON.stringify({ pending: this.snapshot.pending, state: this.snapshot.state, legacyMigrated: this.legacyRead });
    const write = this.writing.catch(() => undefined).then(async () => {
      if (!this.active) throw new Error("Conversation closed");
      if (!this.outboxReady) throw Object.assign(new Error("Outbox unavailable"), { code: "CHAT_STORAGE_FAILED", stage: "persistence" });
      try { await this.deps.storage.setItem(this.outboxKey, record); }
      catch (error) {
        // A storage acknowledgement can be lost after the write committed.
        if (await this.deps.storage.getItem(this.outboxKey).catch(() => null) !== record)
          throw Object.assign(new Error("Outbox could not be saved"), { code: "CHAT_STORAGE_FAILED", stage: "persistence" });
      }
      void this.deps.publish?.(this.snapshot).catch(() => undefined);
      this.cacheHistory();
    });
    this.writing = write;
    return write;
  }
  private cacheHistory() {
    if (!this.legacyRead) return;
    let messages = this.snapshot.messages.slice(-200);
    let record = JSON.stringify({ messages, state: this.snapshot.state, hasMore: this.snapshot.hasMore || messages.length < this.snapshot.messages.length });
    while (record.length > 250_000 && messages.length) {
      messages = messages.slice(Math.max(1, Math.floor(messages.length / 2)));
      record = JSON.stringify({ messages, state: this.snapshot.state, hasMore: true });
    }
    this.cacheWriting = this.cacheWriting.catch(() => undefined).then(async () => {
      if (this.active) await this.deps.storage.setItem(this.cacheKey, record);
    }).catch(() => undefined); // Expandable history is never the durable outgoing queue.
  }
  private saveCache() { void this.persist().catch(() => this.update({ error: "storage" })); }
  private cutoff() { return [this.snapshot.state?.clearedBefore, this.snapshot.state?.deletedAt].filter((value): value is string => Boolean(value)).sort(compareTimestamps).at(-1); }
  private allowed(message: DirectMessage) {
    const cutoff = this.cutoff();
    return message.threadId === this.thread && (!this.visibleFrom || compareTimestamps(message.createdAt,this.visibleFrom)>=0) && (!cutoff || compareTimestamps(message.createdAt, cutoff) > 0);
  }
  private merge(base: DirectMessage[], changes: Iterable<MessageChange>) {
    const rows = new Map(base.filter(message => this.allowed(message)).map(message => [message.id, message]));
    for (const change of changes) {
      if (change.kind === "delete") rows.delete(change.id);
      else if (this.allowed(change.message)) rows.set(change.message.id, change.message);
    }
    return [...rows.values()].map(concealRecalledMessage).sort(compareMessages);
  }
  async start() {
    if(this.deps.authorize)try{this.visibleFrom=(await this.deps.authorize()).visibleFrom;}catch(error){if((error as {code?:string}).code==="42501"){await this.revokeAccess();this.hydrated();return;}this.update({loading:false,failure:chatSendFailure(error),error:"load"});}
    try {
      const confirmedClear = await this.deps.storage.getItem(`peefit:chat-clear:v1:${this.user}:${this.thread}`);
      const value = await this.deps.storage.getItem(this.cacheKey);
      if (!this.active) return;
      this.legacyRead = true;
      if (value) {
        const record = JSON.parse(value);
        const messages: DirectMessage[] = Array.isArray(record.messages) ? record.messages.filter((row: DirectMessage) => row.threadId === this.thread && typeof row.id === "string" && typeof row.createdAt === "string") : [];
        const pending: PendingMessage[] = Array.isArray(record.pending) ? record.pending.filter((row: PendingMessage) => row.threadId === this.thread && row.senderId === this.user && typeof row.clientMessageId === "string").map((row: PendingMessage) => ({ ...row, status: "failed" })) : [];
        const savedState = record.state;
        if (confirmedClear && Number.isFinite(Date.parse(confirmedClear)) && (!savedState?.clearedBefore || compareTimestamps(confirmedClear, savedState.clearedBefore) > 0)) {
          record.state = { ...savedState, clearedBefore: confirmedClear, markedUnread: false };
        }
        const cutoff = record.state?.clearedBefore;
        this.update({ messages: messages.filter(message=>this.allowed(message)&&(!cutoff||compareTimestamps(message.createdAt,cutoff)>0)),
          pending: pending.filter(message=>(!cutoff||compareTimestamps(message.createdAt,cutoff)>0)&&(!this.visibleFrom||compareTimestamps(message.createdAt,this.visibleFrom)>=0)),
          state: record.state, hasMore: Boolean(record.hasMore) });
      }
    } catch { /* A corrupt/unavailable cache must not prevent a server load. */ }
    try {
      const saved = await this.deps.storage.getItem(this.outboxKey);
      if (saved !== null) {
        const record = JSON.parse(saved);
        if (!Array.isArray(record.pending)) throw new Error("Invalid outgoing record");
        const pending: PendingMessage[] = record.pending.filter((row: PendingMessage) => row.threadId === this.thread && row.senderId === this.user && typeof row.clientMessageId === "string").map((row: PendingMessage) => ({ ...row, status: "failed", transfer: undefined }));
        const combined = record.legacyMigrated ? pending : [...pending,...this.snapshot.pending.filter(row=>!pending.some(saved=>saved.clientMessageId===row.clientMessageId))];
        const state=record.state ?? this.snapshot.state;
        if(state && this.snapshot.state?.clearedBefore && (!state.clearedBefore || compareTimestamps(this.snapshot.state.clearedBefore,state.clearedBefore)>0))state.clearedBefore=this.snapshot.state.clearedBefore;
        this.update({ pending: combined.filter(row=>(!state?.clearedBefore||compareTimestamps(row.createdAt,state.clearedBefore)>0)&&(!this.visibleFrom||compareTimestamps(row.createdAt,this.visibleFrom)>=0)), state });
      }
      this.outboxReady = true;
      // Migrate legacy pending records before a bounded history rewrite can replace them.
      await this.persist();
    } catch { this.outboxReady = false; this.update({ error: "storage" }); }
    if (!this.active) { this.hydrated(); return; }
    this.unsubscribe = this.deps.subscribe(this.thread, this.user, change => {
      if (!this.active) return;
      if (change.kind === "upsert" && change.message.threadId !== this.thread) return;
      this.events.set(change.kind === "delete" ? change.id : change.message.id, change);
      this.update({ messages: this.merge(this.snapshot.messages, [change]) });
      this.saveCache();
      // Hydrate shared post previews, re-read state, and repair DELETE events
      // which may contain only a primary key under Supabase RLS.
      if (change.kind === "delete" || change.message.sharedPostId) void this.sync();
      else void this.markRead();
    }, () => { if (this.active) void this.sync(); }, connected => {
      if (!this.active) return;
      const reconnect = connected && !this.connected;
      this.connected = connected;
      if (reconnect) void this.sync();
      // Channel errors do not prove HTTP is offline; leave cached data intact.
    });
    try { await this.deps.publish?.(this.snapshot); } catch { /* An index failure must not block loading. */ }
    this.hydrated();
    await this.sync();
  }
  revokeAccess():Promise<void> {
    if(this.revoking)return this.revoking;
    if(!this.active)return Promise.resolve();
    this.revoking=this.performRevocation();return this.revoking;
  }
  private async performRevocation() {
    const pending=this.snapshot.pending;this.update({accessRevoked:true,messages:[],pending:[],state:undefined,loading:false,hasMore:false});
    this.active=false;this.transfers.forEach(value=>value.abort());if(this.readRetry)clearTimeout(this.readRetry);this.unsubscribe();this.hydrated();
    await this.writing.catch(()=>undefined);
    await this.cacheWriting.catch(()=>undefined);
    await this.deps.storage.setItem(this.outboxKey,JSON.stringify({pending:[]}));
    await this.deps.storage.setItem(this.cacheKey,"");
    await Promise.all(pending.map(message=>this.deps.release?.(message).catch(()=>undefined)));
  }
  stop() { this.active = false; this.transfers.forEach(value=>value.abort()); if (this.readRetry) clearTimeout(this.readRetry); this.hydrated(); this.unsubscribe(); this.listeners.clear(); }
  sync = (): Promise<void> => {
    if (!this.active) return Promise.resolve();
    if (this.syncing) { this.syncAgain = true; return this.syncing; }
    this.syncing = this.performSync().finally(() => {
      this.syncing = undefined;
      if (this.syncAgain && this.active) { this.syncAgain = false; void this.sync(); }
    });
    return this.syncing;
  };
  private async performSync() {
    this.syncEpoch++;
    this.update({ loading: true, error: undefined });
    const oldestLoaded = this.snapshot.messages[0];
    this.events.clear();
    try {
      if(this.deps.authorize)this.visibleFrom=(await this.deps.authorize()).visibleFrom;
      const state = await this.deps.state(this.thread, this.user);
      let page = await this.deps.page(this.thread, this.user);
      let rows = page.messages;
      const visited = new Set<string>();
      while (page.hasMore && rows.length && oldestLoaded && compareMessages(rows[0], oldestLoaded) > 0) {
        const cursor = rows[0];
        if (visited.has(cursor.id)) throw new Error("Pagination did not advance");
        visited.add(cursor.id);
        page = await this.deps.page(this.thread, this.user, { id: cursor.id, createdAt: cursor.createdAt });
        rows = [...page.messages, ...rows];
        if (!page.messages.length) break;
      }
      if (!this.active) return;
      if (this.snapshot.state?.clearedBefore && (!state.clearedBefore || compareTimestamps(state.clearedBefore, this.snapshot.state.clearedBefore) < 0)) state.clearedBefore = this.snapshot.state.clearedBefore;
      this.update({ state });
      // Replace the loaded range from the server so offline deletion/recall is
      // reconciled too. Events received during this request take precedence.
      const messages = this.merge(rows, this.events.values());
      const delivered = new Set(messages.map(message => message.id));
      const cutoff = this.cutoff();
      const discarded = this.snapshot.pending.filter(message => delivered.has(message.clientMessageId) || cutoff && compareTimestamps(message.createdAt, cutoff) <= 0);
      this.update({ messages, pending: this.snapshot.pending.filter(message => !discarded.includes(message)), loading: false, hasMore: page.hasMore, offline: false, error: undefined, failure: undefined });
      this.saveCache();
      discarded.forEach(message => { void this.deps.release?.(message).catch(() => undefined); });
      void this.markRead();
      void this.retryPending();
    } catch (error) { if(this.deps.authorize&&(error as {code?:string}).code==="42501"){await this.revokeAccess();return;} if (this.active) { const failure = chatSendFailure(error); this.update({ loading: false, offline: failure === "connection", failure, error: this.snapshot.messages.length ? "sync" : "load" }); } }
  }
  loadOlder = async () => {
    if (!this.active || this.snapshot.loading || this.snapshot.loadingOlder || !this.snapshot.hasMore) return;
    const oldest = this.snapshot.messages[0];
    if (!oldest) return;
    this.update({ loadingOlder: true, error: undefined });
    const epoch = this.syncEpoch;
    const existingIds = new Set(this.snapshot.messages.map(message => message.id));
    try {
      const page = await this.deps.page(this.thread, this.user, { createdAt: oldest.createdAt, id: oldest.id });
      if (!this.active) return;
      if (epoch !== this.syncEpoch) { this.update({ loadingOlder: false }); return; }
      // Previously visible/realtime messages win over a stale older-page result.
      const older = page.messages.filter(message => !existingIds.has(message.id) && !this.events.has(message.id));
      this.update({ messages: this.merge([...older, ...this.snapshot.messages], this.events.values()), hasMore: page.hasMore, loadingOlder: false, offline: false, error: undefined, failure: undefined });
      this.saveCache();
    } catch (error) { if (this.active) { const failure = chatSendFailure(error); this.update({ loadingOlder: false, offline: failure === "connection", failure, error: "older" }); } }
  };
  applyClearedHistory = async (cutoff: string) => {
    if (!this.active || !Number.isFinite(Date.parse(cutoff))) return;
    this.syncEpoch++;
    const clearedBefore = [this.snapshot.state?.clearedBefore, cutoff].filter((value): value is string => Boolean(value)).sort(compareTimestamps).at(-1)!;
    const discarded = this.snapshot.pending.filter(message => compareTimestamps(message.createdAt, clearedBefore) <= 0 && message.status !== "sending");
    this.update({ state: { ...this.snapshot.state, archived: this.snapshot.state?.archived ?? false, muted: this.snapshot.state?.muted ?? false, pinned: this.snapshot.state?.pinned ?? false, clearedBefore, markedUnread: false },
      messages: this.snapshot.messages.filter(message => compareTimestamps(message.createdAt, clearedBefore) > 0),
      pending: this.snapshot.pending.filter(message => !discarded.includes(message)), hasMore: false });
    try { await this.persist(); } catch { this.update({ error: "storage" }); }
    discarded.forEach(message => { void this.deps.release?.(message).catch(() => undefined); });
  };
  retryReadStatus = () => {
    if (!this.active) return;
    if (this.readRetry) clearTimeout(this.readRetry);
    this.readRetry = undefined; this.readAttempts = 0;
    if (this.snapshot.error === "read") this.update({ error: undefined });
    void this.markRead();
  };
  private async markRead() {
    if (!this.active || this.readRetry || this.snapshot.error === "read") return;
    if (!this.snapshot.state?.markedUnread && !this.snapshot.messages.some(message => message.senderId !== this.user && !message.readAt && !message.recalledAt)) return;
    if (this.reading) { this.readAgain = true; return; }
    this.reading = true;
    try {
      await this.deps.read(this.thread, this.user);
      if (!this.active) return;
      this.readAttempts = 0;
      if (this.getSnapshot().error === "read") this.update({ error: undefined });
    } catch (error) {
      if (!this.active) return;
      const failure = error as { code?: string; message?: string; status?: number };
      const temporary = failure.status === 429 || (failure.status ?? 0) >= 500 ||
        /network request failed|failed to fetch|timeout|timed out|abort/i.test(failure.message ?? "") ||
        ["57014", "53300", "PGRST000", "PGRST001", "PGRST002"].includes(failure.code ?? "");
      if (temporary && this.readAttempts < 3) {
        const delay = [1000, 5000, 15000][this.readAttempts++];
        this.readRetry = setTimeout(() => { this.readRetry = undefined; void this.markRead(); }, delay);
      } else {
        if (!this.snapshot.error) this.update({ error: "read" });
        // Only a diagnostic code is logged, never message content or credentials.
        console.warn("Chat read status failed", failure.code ?? (temporary ? "temporary" : "unclassified"));
      }
      this.readAgain = false;
    } finally {
      this.reading = false;
      if (this.readAgain && this.active) { this.readAgain = false; void this.markRead(); }
    }
  }
  private async recoverOutbox() {
    if (!this.outboxReady) {
      try {
        const saved=await this.deps.storage.getItem(this.outboxKey);
        if(saved){const record=JSON.parse(saved);if(!Array.isArray(record.pending))throw new Error("Invalid outgoing record");this.update({pending:[...this.snapshot.pending,...record.pending.filter((row:PendingMessage)=>row.threadId===this.thread&&row.senderId===this.user&&!this.snapshot.pending.some(known=>known.clientMessageId===row.clientMessageId))]});}
        this.outboxReady=true;
      } catch { throw Object.assign(new Error("Outbox unavailable"),{code:"CHAT_STORAGE_FAILED",stage:"persistence"}); }
    }
  }
  enqueue = async (input: Omit<PendingMessage, "status" | "createdAt">) => {
    if (!this.active || input.threadId !== this.thread || input.senderId !== this.user) throw new Error("Invalid conversation scope");
    await this.hydration;
    if (!this.active) throw new Error("Conversation closed");
    await this.recoverOutbox();
    if (this.snapshot.messages.some(row => row.id === input.clientMessageId) || this.snapshot.pending.some(row => row.clientMessageId === input.clientMessageId)) return;
    let message: PendingMessage = { ...input, createdAt: new Date().toISOString(), status: "pending" };
    if (this.deps.stage) message = await this.deps.stage(message);
    if (!this.active) { await this.deps.release?.(message).catch(()=>undefined); throw new Error("Conversation closed"); }
    this.update({ pending: [...this.snapshot.pending, message] });
    try { await this.persist(); }
    catch {
      this.update({ pending: this.snapshot.pending.filter(row => row.clientMessageId !== message.clientMessageId), error: "storage" });
      // Keep staged files if a storage acknowledgement is uncertain. The composer retries with the same ID.
      throw Object.assign(new Error("Local send could not be saved"),{code:"CHAT_STORAGE_FAILED",stage:"persistence"});
    }
    void this.retryPending();
  };
  retryPending = (): Promise<void> => {
    if (!this.active) return Promise.resolve();
    if (this.sending) return this.sending;
    this.sending = this.drain().finally(() => {
      this.sending = undefined;
      if (this.active && !this.snapshot.offline && this.snapshot.pending[0]?.status === "pending") void this.retryPending();
    });
    return this.sending;
  };
  private async drain() {
    try { await this.recoverOutbox(); } catch { this.update({error:"storage"}); return; }
    for (const queued of [...this.snapshot.pending]) {
      if (!this.active) return;
      if (!this.snapshot.pending.some(row => row.clientMessageId === queued.clientMessageId)) continue;
      this.update({ pending: this.snapshot.pending.map(row => row.clientMessageId === queued.clientMessageId ? { ...row, status: "sending", failure: undefined } : row) });
      let prepared=queued;
      try {
        const abort = new AbortController(); this.transfers.set(queued.clientMessageId,abort);
        const progress = (transfer: SendProgress) => {
          if (this.active) this.update({ pending: this.snapshot.pending.map(row => row.clientMessageId === queued.clientMessageId ? { ...row, transfer } : row) });
        };
        prepared = this.deps.prepare ? await this.deps.prepare(queued,progress,abort.signal) : queued;
        if (!this.active || abort.signal.aborted || !this.snapshot.pending.some(row=>row.clientMessageId===queued.clientMessageId)) throw Object.assign(new Error("Cancelled"),{code:"MEDIA_CANCELLED"});
        this.update({pending:this.snapshot.pending.map(row=>row.clientMessageId===queued.clientMessageId?{...prepared,status:"sending",transfer:row.transfer}:row)});
        await this.persist();
        const sent = await this.deps.send(prepared, progress, abort.signal);
        if (!this.active) return;
        if (sent.id !== queued.clientMessageId || sent.threadId !== this.thread || sent.senderId !== this.user) throw new Error("Invalid acknowledgement");
        this.events.set(sent.id, { kind: "upsert", message: sent });
        this.update({ messages: this.merge(this.snapshot.messages, [{kind:"upsert",message:sent}]), pending: this.snapshot.pending.filter(row => row.clientMessageId !== sent.id), offline: false });
        this.saveCache();
        void this.deps.release?.(prepared).catch(() => undefined);
      } catch (error) {
        if (!this.snapshot.pending.some(row=>row.clientMessageId===queued.clientMessageId)) { await this.deps.release?.(prepared).catch(()=>undefined); continue; }
        const failure = chatSendFailure(error);
        this.update({ pending: this.snapshot.pending.map(row => row.clientMessageId === queued.clientMessageId ? { ...row, status: "failed", failure, diagnostic:chatFailureDiagnostic(error) } : row), offline: failure === "connection" });
        this.saveCache();
        break; // Preserve outgoing order and avoid flooding an offline connection.
      } finally { this.transfers.delete(queued.clientMessageId); }
    }
  }
  discard = async (id: string) => {
    const message = this.snapshot.pending.find(row => row.clientMessageId === id);
    if (!message || message.status === "sending" && (!this.transfers.has(id) || message.transfer?.stage === "insertion")) return false;
    const previous = this.snapshot.pending;
    this.update({ pending: previous.filter(row => row.clientMessageId !== id) });
    try { await this.persist(); }
    catch { this.update({ pending: previous, error: "storage" }); return; }
    this.transfers.get(id)?.abort();
    if (message.status !== "sending") await this.deps.release?.(message);
    return true;
  };
  applyConfirmedAction = (id: string, action: "delete" | "recall") => {
    if (!this.active) return;
    const message = this.snapshot.messages.find(row=>row.id===id);
    if (!message) return;
    const change: MessageChange = action === "delete" ? {kind:"delete",id} : {kind:"upsert",message:{...message,content:"",mediaUrl:undefined,mediaType:undefined,attachments:undefined,location:undefined,sharedPostId:undefined,sharedPost:undefined,recalledAt:new Date().toISOString()}};
    this.events.set(id,change);
    this.update({messages:this.merge(this.snapshot.messages,[change])});
    this.saveCache();
  };
  ensureVisible = async (id: string) => {
    await this.hydration;
    if (!this.active) return false;
    if (this.syncing) await this.syncing;
    if (this.snapshot.messages.some(row => row.id === id)) return true;
    if (this.deps.locate && !await this.deps.locate(this.thread, this.user, id)) return false;
    while (this.active && this.snapshot.hasMore) {
      const previous = this.snapshot.messages[0]?.id;
      await this.loadOlder();
      if (this.snapshot.messages.some(row => row.id === id)) return true;
      if (previous === this.snapshot.messages[0]?.id) break;
    }
    return false;
  };
}

export type InboxSnapshot = { threads: DirectThread[] | null; loading: boolean; error: boolean };
export class ReliableInbox {
  private snapshot: InboxSnapshot = { threads: null, loading: false, error: false };
  private listeners = new Set<() => void>();
  private active = true;
  private generation = 0;
  private unsubscribe: () => void = () => undefined;
  private serverThreads: DirectThread[] = [];
  constructor(readonly user: string, private deps: { storage: ConversationDependencies["storage"]; load(): Promise<DirectThread[]>; local?(threads: DirectThread[]): Promise<DirectThread[]>; subscribe(refresh: () => void): () => void }) {}
  getSnapshot = () => this.snapshot;
  listen = (listener: () => void) => { this.listeners.add(listener); return () => this.listeners.delete(listener); };
  private update(patch: Partial<InboxSnapshot>) {
    if (!this.active) return;
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach(listener => listener());
  }
  async start() {
    const initialGeneration = this.generation;
    try {
      const value = await this.deps.storage.getItem(`peefit:inbox:v1:${this.user}`);
      if (value && this.generation === initialGeneration) {
        const rows = JSON.parse(value);
        if (Array.isArray(rows)) { this.serverThreads = rows.filter(row => typeof row.id === "string"); this.update({ threads: this.serverThreads }); }
      }
    } catch { /* Server loading must work without a cache. */ }
    if (!this.active) return;
    this.unsubscribe = this.deps.subscribe(() => { void this.refresh(); });
    await this.refresh();
  }
  refresh = async () => {
    const generation = ++this.generation;
    this.update({ loading: true });
    try {
      const server = await this.deps.load();
      let threads = server;
      try { if (this.deps.local) threads = await this.deps.local(server); } catch { /* A secondary index failure must not hide server threads. */ }
      if (!this.active || generation !== this.generation) return;
      this.serverThreads = server;
      this.update({ threads, error: false, loading: false });
      // A cache failure is not an inbox/network failure.
      try { await this.deps.storage.setItem(`peefit:inbox:v1:${this.user}`, JSON.stringify(server)); } catch { /* refreshable */ }
    } catch {
      let threads = this.serverThreads;
      try { if (this.deps.local) threads = await this.deps.local(threads); } catch { threads = this.snapshot.threads ?? threads; }
      if (generation === this.generation) this.update({ loading: false, error: true, threads });
    }
  };
  refreshLocal = async () => {
    const generation = this.generation;
    try { const threads = this.deps.local ? await this.deps.local(this.serverThreads) : this.serverThreads;
      if (this.active && generation === this.generation) this.update({threads});
    } catch { /* Keep the visible inbox if local storage is unavailable. */ }
  };
  stop() { this.active = false; this.generation++; this.unsubscribe(); this.listeners.clear(); }
}
