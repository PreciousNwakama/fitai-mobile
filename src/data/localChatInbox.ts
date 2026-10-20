import AsyncStorage from "@react-native-async-storage/async-storage";
import type { DirectThread } from "../services/MessagingService";
import { compareTimestamps } from "./chatReliability";
import type { PendingMessage } from "./chatReliability";

type Entry = { thread: DirectThread; draft?: string; draftAt?: string; pending?: PendingMessage[] };
type Storage = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void>; getAllKeys?(): Promise<readonly string[]> };
export class LocalChatInbox {
  private accounts = new Map<string, Map<string, Entry>>();
  private writes = new Map<string, Promise<void>>();
  private listeners = new Map<string, Set<() => void>>();
  constructor(private storage: Storage) {}
  private async read(user: string) {
    if (!this.accounts.has(user)) {
      const raw = await this.storage.getItem(`peefit:local-inbox:v1:${user}`);
      let entries: Entry[] = [];
      try {
        const parsed = JSON.parse(raw ?? "[]");
        if (Array.isArray(parsed)) entries = parsed.filter(e => typeof e?.thread?.id === "string" && ["private", "group"].includes(e.thread.threadType) && Number.isFinite(Date.parse(e.thread.lastMessageAt))).map(e => ({
          ...e, draft:typeof e.draft==="string"?e.draft:undefined,
          pending:Array.isArray(e.pending)?e.pending.filter((p:PendingMessage)=>p&&p.senderId===user&&p.threadId===e.thread.id&&Number.isFinite(Date.parse(p.createdAt))):[],
          thread:{...e.thread,title:typeof e.thread.title==="string"?e.thread.title:undefined,otherUserId:typeof e.thread.otherUserId==="string"?e.thread.otherUserId:"",lastMessage:typeof e.thread.lastMessage==="string"?e.thread.lastMessage:undefined}
        }));
      } catch { /* A corrupt index does not affect drafts/outbox themselves. */ }
      if (!raw && this.storage.getAllKeys) {
        const draftPrefix=`peefit:chat-draft:${user}:`, cachePrefix=`peefit:chat:v1:${user}:`,outboxPrefix=`peefit:chat-outbox:v2:${user}:`;
        const primaryOutboxes=new Set<string>();
        let metadata: DirectThread[]=[];
        try { const parsed=JSON.parse(await this.storage.getItem(`peefit:inbox:v1:${user}`)??"[]"); if(Array.isArray(parsed)) metadata=parsed; } catch { /* Metadata is optional. */ }
        const imported=new Map<string,Entry>();
        for(const key of await this.storage.getAllKeys()) {
          const draftKey=key.startsWith(draftPrefix), cacheKey=key.startsWith(cachePrefix),outboxKey=key.startsWith(outboxPrefix);
          if(!draftKey&&!cacheKey&&!outboxKey) continue;
          const id=key.slice((draftKey?draftPrefix:outboxKey?outboxPrefix:cachePrefix).length);
          if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) continue;
          const entry=imported.get(id)??{thread:metadata.find(t=>t.id===id)??{id,otherUserId:"",threadType:"private",lastMessageAt:new Date().toISOString(),unread:0,archived:false,muted:false,pinned:false,markedUnread:false}};
          try {
            const value=await this.storage.getItem(key);
            if(draftKey) { entry.draft=value??""; entry.draftAt=entry.thread.lastMessageAt; }
            else {
              const cache=JSON.parse(value??"{}");
              if(outboxKey||!primaryOutboxes.has(id))entry.pending=Array.isArray(cache.pending)?cache.pending.filter((p:PendingMessage)=>p.senderId===user&&p.threadId===id).map((p:PendingMessage)=>({...p,status:"failed"})):[];
              if(outboxKey)primaryOutboxes.add(id);
              const last=Array.isArray(cache.messages)?cache.messages.at(-1):undefined;
              if(last?.threadId===id) { entry.thread.lastMessage=last.content; entry.thread.lastMessageAt=last.createdAt; entry.thread.otherUserId=last.senderId===user?last.receiverId??"":last.senderId; }
              entry.thread.otherUserId ||= entry.pending?.at(-1)?.receiverId??"";
              const clear=await this.storage.getItem(`peefit:chat-clear:v1:${user}:${id}`);
              entry.thread={...entry.thread,clearedBefore:[cache.state?.clearedBefore,clear].filter((value):value is string=>Boolean(value)).sort(compareTimestamps).at(-1),deletedAt:cache.state?.deletedAt};
            }
            imported.set(id,entry);
          } catch { /* One damaged legacy cache must not hide the remaining drafts. */ }
        }
        entries=[...imported.values()];
      }
      if (!this.accounts.has(user)) this.accounts.set(user, new Map(entries.map(e => [e.thread.id, e])));
    }
    return this.accounts.get(user)!;
  }
  listen(user: string, listener: () => void) {
    const listeners = this.listeners.get(user) ?? new Set(); listeners.add(listener); this.listeners.set(user, listeners);
    return () => { listeners.delete(listener); };
  }
  update(user: string, thread: DirectThread, patch: Omit<Partial<Entry>, "thread"> = {}) {
    const write = (this.writes.get(user) ?? Promise.resolve()).catch(() => undefined).then(async () => {
      const entries = await this.read(user);
      const before = entries.get(thread.id);
      if (patch.draft === before?.draft) patch = { ...patch, draftAt: before?.draftAt };
      entries.set(thread.id, { ...before, ...patch, thread: { ...before?.thread, ...thread, title:thread.title??before?.thread.title, avatarUrl:thread.avatarUrl??before?.thread.avatarUrl, handle:thread.handle??before?.thread.handle } });
      this.listeners.get(user)?.forEach(listener => listener());
      await this.storage.setItem(`peefit:local-inbox:v1:${user}`, JSON.stringify([...entries.values()]));
    });
    this.writes.set(user, write); return write;
  }
  forget(user: string, id: string) {
    const write=(this.writes.get(user)??Promise.resolve()).catch(()=>undefined).then(async()=>{
      const entries=await this.read(user);entries.delete(id);
      this.listeners.get(user)?.forEach(listener=>listener());
      await this.storage.setItem(`peefit:local-inbox:v1:${user}`,JSON.stringify([...entries.values()]));
    });this.writes.set(user,write);return write;
  }
  async merge(user: string, server: DirectThread[]): Promise<DirectThread[]> {
    await this.writes.get(user)?.catch(() => undefined);
    const entries = await this.read(user);
    const rows = new Map(server.map(thread => [thread.id, thread]));
    for (const entry of entries.values()) {
      const live = rows.get(entry.thread.id);
      const base = live ?? entry.thread;
      const cutoff = [base.clearedBefore, base.deletedAt, entry.thread.clearedBefore, entry.thread.deletedAt].filter((value): value is string=>Boolean(value)).sort(compareTimestamps).at(-1);
      const pending = entry.pending?.filter(p => p.senderId === user && (!cutoff || compareTimestamps(p.createdAt,cutoff)>0)).at(-1);
      const draft = entry.draft?.trim();
      const hasDraft = Boolean(draft && (!base.deletedAt || compareTimestamps(entry.draftAt??"",base.deletedAt)>0));
      // A local message is retained if a server refresh has not found its thread.
      if (!live && !pending && !hasDraft && (!entry.thread.lastMessage || cutoff && compareTimestamps(entry.thread.lastMessageAt,cutoff)<=0)) continue;
      const status = hasDraft ? "draft" : pending?.status;
      const latest = compareTimestamps(entry.thread.lastMessageAt,base.lastMessageAt)>0 ? entry.thread : base;
      const preview = cutoff && compareTimestamps(latest.lastMessageAt,cutoff)<=0 ? undefined : latest.lastMessage;
      rows.set(base.id, { ...entry.thread, ...base, title:base.title??entry.thread.title,avatarUrl:base.avatarUrl??entry.thread.avatarUrl,
        lastMessage: hasDraft ? entry.draft : pending ? pending.content || undefined : preview,
        lastMessageAt: hasDraft ? entry.draftAt ?? base.lastMessageAt : pending?.createdAt ?? latest.lastMessageAt,
        localStatus: status, archived: base.archived, unread: base.unread });
    }
    return [...rows.values()].sort((a,b) => Number(b.pinned)-Number(a.pinned) || Date.parse(b.lastMessageAt)-Date.parse(a.lastMessageAt));
  }
}
export const localChatInbox = new LocalChatInbox(AsyncStorage);
