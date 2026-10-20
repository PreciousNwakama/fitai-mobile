import {storyRpc} from "./StoryEngagementService";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { chatT } from "../utils/chatLocalization";
import { supabase } from "../lib/supabase";
import { isSharedLocation, type SharedLocation } from "./LocationSharingService";
import { loadCommunityPosts, type CommunityPost } from "../data/community";

export type DirectThread = {
  localStatus?: "draft" | "pending" | "sending" | "failed";
  id: string;
  otherUserId: string;
  threadType: "private" | "group";
  title?: string;
  avatarUrl?: string;
  handle?: string;
  lastMessage?: string;
  lastMessageAt: string;
  unread: number;
  archived: boolean;
  muted: boolean;
  pinned: boolean;
  markedUnread: boolean;
  clearedBefore?: string;
  deletedAt?: string;
};

export type ChatContact = PublicChatProfile & {
  relationship: "friend" | "recent" | "following" | "follower" | "pending_sent" | "pending_received" | "member";
  isFrequent: boolean;
  lastContactedAt?: string;
};
export type ChatMessageSearchResult = { messageId: string; threadId: string; content: string; createdAt: string };
export type ThreadStatePatch = { archivedAt?: string | null; mutedUntil?: string | null; pinnedAt?: string | null; markedUnread?: boolean; clearedBefore?: string | null; deletedAt?: string | null };
export type ThreadUserState = { archived: boolean; muted: boolean; pinned: boolean; markedUnread: boolean; clearedBefore?: string; deletedAt?: string; showNicknames?:boolean };
export type MessageCursor = { createdAt: string; id: string };
export type DirectMessagePage = { messages: DirectMessage[]; hasMore: boolean };
export type MessageChange = { kind: "upsert"; message: DirectMessage } | { kind: "delete"; id: string };

export type DirectMessage = {
  attachments?: { type: "image" | "video" | "file"; uri: string; storagePath?: string }[];
  id: string;
  threadId: string;
  senderId: string;
  receiverId?: string;
  content: string;
  mediaUrl?: string;
  mediaType?: "image" | "video" | "file" | "voice";
  messageType: "text" | "image" | "video" | "voice" | "location" | "shared_post" | "album";
  storyReplyId?: string;
  sharedPostId?: string;
  sharedPost?: CommunityPost;
  location?: SharedLocation;
  createdAt: string;
  readAt?: string;
  replyToId?: string;
  recalledAt?: string;
};

export type PublicChatProfile = { id: string; name: string; handle?: string; avatarUrl?: string };

export async function loadPublicChatProfile(profileId: string): Promise<PublicChatProfile | null> {
  if (!supabase || !isUuid(profileId)) return null;
  const { data, error } = await supabase.rpc("get_public_profile", { profile_id: profileId });
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | undefined;
  return row ? { id: profileId, name: (row.full_name as string | null) || chatT("member"), handle: row.handle as string | undefined, avatarUrl: row.avatar_url as string | undefined } : null;
}

export function isUuid(value: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }

export async function loadChatThread(threadId: string, userId: string) {
  if (!supabase) throw new Error("Messaging unavailable");
  const { data, error } = await supabase.from("message_threads").select("thread_type,user1_id,user2_id,title").eq("id",threadId).single();
  if (error) throw error;
  if (data.thread_type !== "group" && data.user1_id !== userId && data.user2_id !== userId) throw new Error("Conversation unavailable");
  return { group:data.thread_type === "group", recipientId:data.thread_type === "group" ? undefined : data.user1_id === userId ? data.user2_id as string : data.user1_id as string };
}

function orderUsers(a: string, b: string) { return a < b ? [a, b] : [b, a]; }

export async function getOrCreateDirectThread(userId: string, otherUserId: string) {
  if (!supabase || !userId || !otherUserId || userId === otherUserId) return null;
  const [user1, user2] = orderUsers(userId, otherUserId);
  const { data: existing, error: findError } = await supabase.from("message_threads").select("id,user1_id,user2_id").eq("user1_id", user1).eq("user2_id", user2).maybeSingle<{ id: string; user1_id: string; user2_id: string }>();
  if (findError) throw findError;
  if (existing) { await restoreThreadForUser(existing.id, userId); return existing.id; }
  const { data: created, error } = await supabase.from("message_threads").insert({ user1_id: user1, user2_id: user2, thread_type: "private", created_by: userId, last_message_at: new Date().toISOString() }).select("id").single<{ id: string }>();
  if (!error && created) return created.id;
  if (error?.code === "23505") {
    const { data: raceWinner, error: raceError } = await supabase.from("message_threads").select("id").eq("user1_id", user1).eq("user2_id", user2).single<{ id: string }>();
    if (raceError) throw raceError;
    return raceWinner.id;
  }
  throw error ?? new Error("Could not create conversation.");
}

export async function loadDirectThreads(userId: string): Promise<DirectThread[]> {
  if (!userId) return [];
  if (!supabase) throw new Error("Messaging unavailable");
  const membership = await supabase.from("message_thread_members").select("thread_id").eq("user_id", userId);
  if (membership.error) throw membership.error;
  const groupIds = (membership.data ?? []).map(row => String(row.thread_id)).filter(isUuid);
  const memberFilter = `user1_id.eq.${userId},user2_id.eq.${userId}${groupIds.length ? `,id.in.(${groupIds.join(",")})` : ""}`;
  const result = await supabase.from("message_threads").select("id,user1_id,user2_id,last_message_at,thread_type,title,avatar_url").or(memberFilter).order("last_message_at", { ascending: false });
  let rows: Array<Record<string, unknown>>;
  if (result.error) {
    if (!["42703","PGRST204"].includes(result.error.code)) throw result.error;
    const legacy = await supabase.from("message_threads").select("id,user1_id,user2_id,last_message_at").or(memberFilter).order("last_message_at", { ascending: false });
    if (legacy.error) throw legacy.error;
    rows = (legacy.data ?? []).map((row) => ({ ...row, thread_type: "private", title: null, avatar_url: null }));
  } else rows = (result.data ?? []) as Array<Record<string, unknown>>;
  const stateResult = await supabase.from("message_thread_user_state").select("thread_id,archived_at,muted_until,pinned_at,marked_unread,cleared_before,deleted_at,last_read_at").eq("user_id", userId);
  if (stateResult.error) throw stateResult.error;
  const stateByThread = new Map((stateResult.data ?? []).map((state) => [String(state.thread_id), state]));
  const threads = await Promise.all((rows ?? []).map(async (row) => {
    const threadType: DirectThread["threadType"] = row.thread_type === "group" ? "group" : "private";
    const state = stateByThread.get(String(row.id));
    const otherUserId = threadType === "private" ? (row.user1_id === userId ? row.user2_id : row.user1_id) : "";
    const cutoff = [state?.cleared_before, state?.deleted_at].filter(Boolean).sort().at(-1) as string | undefined;
    const [{ data: latest }, unread, liveProfile] = await Promise.all([
      loadLatestThreadMessage(row.id as string, state?.cleared_before as string | undefined, state?.deleted_at as string | undefined),
      threadType === "private" ? countUnreadThread(row.id as string, userId, cutoff) : countUnreadGroup(row.id as string, userId, [cutoff,state?.last_read_at].filter(Boolean).sort().at(-1) as string | undefined),
      threadType === "private" ? loadPublicChatProfile(otherUserId as string) : Promise.resolve(null)
    ]);
    return { id: row.id as string, otherUserId: otherUserId as string, threadType, title: liveProfile?.name ?? row.title as string | undefined, avatarUrl: liveProfile?.avatarUrl ?? row.avatar_url as string | undefined, handle: liveProfile?.handle, lastMessage: latest?.message_type === "voice" ? chatT("voiceMessage") : latest?.message_type === "location" ? chatT("sharedLocationPreview") : latest?.message_type === "shared_post" ? chatT("sharedPostPreview") : latest?.message_type === "video" ? chatT("video") : latest?.message_type === "image" ? chatT("photo") : latest?.message_type === "album" ? latest?.content || chatT("photo") : latest?.content ?? undefined, lastMessageAt: (latest?.created_at as string | undefined) ?? (row.last_message_at as string), unread: state?.marked_unread ? Math.max(1, unread) : unread, archived: Boolean(state?.archived_at), muted: Boolean(state?.muted_until && new Date(String(state.muted_until)).getTime() > Date.now()), pinned: Boolean(state?.pinned_at), markedUnread: Boolean(state?.marked_unread), clearedBefore: state?.cleared_before as string | undefined, deletedAt: state?.deleted_at as string | undefined };
  }));
  return threads.filter((thread) => !thread.deletedAt || new Date(thread.lastMessageAt).getTime() > new Date(thread.deletedAt).getTime()).sort((a, b) => Number(b.pinned) - Number(a.pinned) || new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
}

async function countUnreadThread(threadId: string, userId: string, cutoff?: string) {
  let query = supabase!.from("messages").select("id", { count: "exact", head: true }).eq("thread_id", threadId).eq("receiver_id", userId).is("read_at", null);
  if (cutoff) query = query.gt("created_at", cutoff);
  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
}

async function countUnreadGroup(threadId: string, userId: string, cutoff?: string) {
  let query = supabase!.from("messages").select("id", { count: "exact", head: true }).eq("thread_id", threadId).neq("sender_id", userId).is("deleted_at", null).is("recalled_at", null);
  if (cutoff) query = query.gt("created_at", cutoff);
  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
}

async function loadLatestThreadMessage(threadId: string, clearedBefore?: string, deletedAt?: string) {
  let query = supabase!.from("messages").select("content,message_type,created_at").eq("thread_id", threadId).is("deleted_at", null);
  const cutoff = [clearedBefore, deletedAt].filter(Boolean).sort().at(-1);
  if (cutoff) query = query.gt("created_at", cutoff);
  const rich = await query.order("created_at", { ascending: false }).limit(1).maybeSingle<{ content: string | null; message_type: string | null; created_at: string }>();
  if (!rich.error) return rich;
  if (!["42703","PGRST204"].includes(rich.error.code)) throw rich.error;
  let legacyQuery = supabase!.from("messages").select("content,created_at").eq("thread_id", threadId).is("deleted_at",null);
  if(cutoff)legacyQuery=legacyQuery.gt("created_at",cutoff);
  const legacy = await legacyQuery.order("created_at", { ascending: false }).limit(1).maybeSingle<{ content: string | null; created_at: string }>();
  if(legacy.error)throw legacy.error;
  return { ...legacy, data: legacy.data ? { ...legacy.data, message_type: "text" } : null };
}

export async function loadDirectMessages(threadId: string, userId?: string): Promise<DirectMessage[]> {
  if (!supabase || !threadId) return [];
  let cutoff: string | undefined;
  if (userId) { const { data } = await supabase.from("message_thread_user_state").select("cleared_before,deleted_at").eq("thread_id", threadId).eq("user_id", userId).maybeSingle(); cutoff = [data?.cleared_before, data?.deleted_at].filter(Boolean).sort().at(-1); }
  let messageQuery = supabase.from("messages").select("id,thread_id,sender_id,receiver_id,content,media_url,media_type,message_type,location,created_at,read_at,reply_to_id,recalled_at,shared_post_id,media_attachments,story_reply_id").eq("thread_id", threadId).is("deleted_at", null);
  if (cutoff) messageQuery = messageQuery.gt("created_at", cutoff);
  const rich = await messageQuery.order("created_at", { ascending: true });
  if (!rich.error) {
    const mapped = (rich.data ?? []).map(mapMessage);
    const postIds = new Set(mapped.map((message) => message.sharedPostId).filter(Boolean));
    if (postIds.size) {
      const posts = await loadCommunityPosts();
      const byId = new Map(posts.map((post) => [post.id, post]));
      return mapped.map((message) => ({ ...message, sharedPost: message.sharedPostId ? byId.get(message.sharedPostId) : undefined }));
    }
    return mapped;
  }
  const legacy = await supabase.from("messages").select("id,thread_id,sender_id,receiver_id,content,media_url,media_type,message_type,location,created_at,read_at").eq("thread_id", threadId).is("deleted_at", null).order("created_at", { ascending: true });
  if (legacy.error) throw legacy.error;
  return (legacy.data ?? []).map(mapMessage);
}

export async function loadDirectMessagePage(threadId: string, userId?: string, before?: MessageCursor, limit = 40): Promise<DirectMessagePage> {
  if (!supabase || !threadId) throw new Error("Messaging unavailable");
  const pageSize = Math.min(Math.max(Number.isFinite(limit) ? Math.floor(limit) : 40, 1), 100);
  let cutoff: string | undefined;
  if (userId) {
    const { data, error } = await supabase.from("message_thread_user_state").select("cleared_before,deleted_at").eq("thread_id", threadId).eq("user_id", userId).maybeSingle();
    if (error) throw error;
    cutoff = [data?.cleared_before, data?.deleted_at].filter(Boolean).sort().at(-1);
  }
  let query = supabase.from("messages").select("id,thread_id,sender_id,receiver_id,content,media_url,media_type,message_type,location,created_at,read_at,reply_to_id,recalled_at,shared_post_id,media_attachments,story_reply_id").eq("thread_id", threadId).is("deleted_at", null);
  if (cutoff) query = query.gt("created_at", cutoff);
  if (before) {
    if (!isUuid(before.id) || !Number.isFinite(Date.parse(before.createdAt)) || !/^[0-9TZ:+.\-]+$/.test(before.createdAt)) throw new Error("Invalid message cursor");
    query = query.or(`created_at.lt.${before.createdAt},and(created_at.eq.${before.createdAt},id.lt.${before.id})`);
  }
  const { data, error } = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).limit(pageSize + 1);
  if (error) throw error;
  const hasMore = (data?.length ?? 0) > pageSize;
  const mapped = (data ?? []).slice(0, pageSize).reverse().map(mapMessage);
  const postIds = new Set(mapped.map((message) => message.sharedPostId).filter(Boolean));
  if (!postIds.size) return { messages: mapped, hasMore };
  const posts = await loadCommunityPosts();
  const byId = new Map(posts.map((post) => [post.id, post]));
  return { messages: mapped.map((message) => ({ ...message, sharedPost: message.sharedPostId ? byId.get(message.sharedPostId) : undefined })), hasMore };
}

export async function locateDirectMessage(threadId: string, userId: string, id: string) {
  if (!supabase || !isUuid(id)) return undefined;
  const state = await loadThreadUserState(threadId,userId);
  const cutoff = [state.clearedBefore,state.deletedAt].filter(Boolean).sort().at(-1);
  let query = supabase.from("messages").select(messageColumns).eq("thread_id",threadId).eq("id",id).is("deleted_at",null);
  if(cutoff)query=query.gt("created_at",cutoff);
  const {data,error}=await query.maybeSingle();
  if(error)throw error;
  return data?mapMessage(data):undefined;
}

export async function loadThreadUserState(threadId: string, userId: string): Promise<ThreadUserState> {
  if (!supabase) throw new Error("Messaging unavailable");
  const { data, error } = await supabase.from("message_thread_user_state").select("archived_at,muted_until,pinned_at,marked_unread,cleared_before,deleted_at,show_nicknames").eq("thread_id", threadId).eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return {
    archived: Boolean(data?.archived_at),
    muted: Boolean(data?.muted_until && new Date(String(data.muted_until)).getTime() > Date.now()),
    pinned: Boolean(data?.pinned_at),
    showNicknames: data?.show_nicknames !== false,
    markedUnread: Boolean(data?.marked_unread),
    clearedBefore: data?.cleared_before as string | undefined,
    deletedAt: data?.deleted_at as string | undefined
  };
}

const messageColumns = "id,thread_id,sender_id,receiver_id,content,media_url,media_type,message_type,location,created_at,read_at,reply_to_id,recalled_at,shared_post_id,media_attachments,story_reply_id";
export type DirectMessageInput = { storyReplyId?: string; threadId: string; senderId: string; receiverId?: string; content?: string; attachments?: DirectMessage["attachments"]; mediaUrl?: string; mediaType?: DirectMessage["mediaType"]; messageType?: DirectMessage["messageType"]; location?: SharedLocation; replyToId?: string; sharedPostId?: string; clientMessageId?: string };

export function createMessageId() {
  // A message identifier, never an authentication token. The database primary
  // key enforces uniqueness and makes retries safe after a lost HTTP response.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const value = Math.floor(Math.random() * 16);
    return (char === "x" ? value : (value & 3) | 8).toString(16);
  });
}

export async function findSentMessage(id: string, threadId: string, senderId: string) {
  if (!supabase) throw new Error("Messaging unavailable");
  const { data, error } = await supabase.from("messages").select(messageColumns).eq("id", id).eq("thread_id", threadId).eq("sender_id", senderId).maybeSingle();
  if (error) throw error;
  return data ? mapMessage(data) : undefined;
}

export async function sendDirectMessage(input: DirectMessageInput) {
  if (!supabase) throw new Error("Messaging unavailable");
  const id = input.clientMessageId ?? createMessageId();
  if (!isUuid(id)) throw new Error("Invalid message identifier");
  const existing = await findSentMessage(id, input.threadId, input.senderId);
  if (existing) return existing;
  if(input.storyReplyId){
    const row=await storyRpc<Record<string,unknown>>("send_story_reply",input.senderId,{target:input.storyReplyId,request_id:id,expected_thread:input.threadId,body:input.content??""});
    return mapMessage(row);
  }
  const thread = await loadChatThread(input.threadId, input.senderId);
  const receiverId = thread.group ? null : thread.recipientId;
  if (!thread.group && (!receiverId || !isUuid(receiverId))) throw new Error("Conversation unavailable");
  const content = input.content?.trim() || null;
  if (!content && !input.mediaUrl && !input.attachments?.length && !input.location && !input.sharedPostId) throw new Error("Message cannot be empty.");
  const messageType = input.attachments?.length ? "album" : input.sharedPostId ? "shared_post" : input.location ? "location" : input.messageType ?? (input.mediaType === "voice" ? "voice" : input.mediaType === "video" ? "video" : input.mediaType === "image" ? "image" : "text");
  const row = { id, thread_id: input.threadId, sender_id: input.senderId, receiver_id: receiverId, content, media_url: input.mediaUrl ?? null, media_type: input.mediaType ?? null, message_type: messageType, location: input.location ?? null, reply_to_id: input.replyToId ?? null, shared_post_id: input.sharedPostId ?? null, ...(input.attachments?.length ? {media_attachments:input.attachments} : {}) };
  const { data, error } = await supabase.from("messages").insert(row).select(messageColumns).single();
  if (error) {
    // Never retry an INSERT with a fresh id or a reduced payload on network/RLS
    // errors. A committed request may have lost only its acknowledgement.
    const committed = await findSentMessage(id, input.threadId, input.senderId).catch(() => undefined);
    if (committed) return committed;
    throw error;
  }
  // Failure of ancillary inbox metadata must not turn a committed message into
  // a failed send. Realtime and subsequent refreshes reconcile the inbox.
  try {
    await supabase.from("message_threads").update({ last_message_at: data.created_at }).eq("id", input.threadId);
    await restoreThreadForUser(input.threadId, input.senderId);
  } catch { /* committed */ }
  return mapMessage(data);
}

export async function deleteDirectMessage(messageId: string) {
  if (!supabase) throw new Error("Messaging unavailable");
  const { error } = await supabase.rpc("hide_chat_message", { target: messageId });
  if (error) throw error;
}

export async function recallDirectMessage(messageId: string) {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc("recall_direct_message", { message_id: messageId });
  if (error) throw error;
  return Boolean(data);
}

export async function markDirectMessagesRead(threadId: string, userId: string) {
  if (!supabase) return;
  const { error } = await supabase.rpc("mark_chat_read", { target: threadId });
  if (error) throw error;
}

export async function updateThreadState(threadId: string, userId: string, patch: ThreadStatePatch) {
  if (!supabase) return;
  const row: Record<string, unknown> = { thread_id: threadId, user_id: userId, updated_at: new Date().toISOString() };
  if ("archivedAt" in patch) row.archived_at = patch.archivedAt;
  if ("mutedUntil" in patch) row.muted_until = patch.mutedUntil;
  if ("pinnedAt" in patch) row.pinned_at = patch.pinnedAt;
  if ("markedUnread" in patch) row.marked_unread = patch.markedUnread;
  if ("clearedBefore" in patch) row.cleared_before = patch.clearedBefore;
  if ("deletedAt" in patch) row.deleted_at = patch.deletedAt;
  const { error } = await supabase.from("message_thread_user_state").upsert(row, { onConflict: "thread_id,user_id" });
  if (error) throw error;
}

export async function restoreThreadForUser(threadId: string, userId: string) { return updateThreadState(threadId, userId, { deletedAt: null }); }
export async function clearThreadForUser(threadId: string, userId: string): Promise<string> {
  if (!supabase || !isUuid(threadId) || !isUuid(userId)) throw new Error("Conversation unavailable");
  const { data, error } = await supabase.rpc("clear_chat_history", { target: threadId });
  if (error) throw error;
  if (typeof data !== "string" || !Number.isFinite(Date.parse(data))) throw new Error("Chat clear confirmation unavailable. Please refresh this conversation.");
  try { await AsyncStorage.setItem(`peefit:chat-clear:v1:${userId}:${threadId}`, data); }
  catch { throw new Error("History cleared on the server, but saved history could not be updated. Please reopen the chat when online."); }
  return data;
}
export async function deleteThreadForUser(threadId: string, userId: string) { return updateThreadState(threadId, userId, { deletedAt: new Date().toISOString(), archivedAt: null, pinnedAt: null, markedUnread: false }); }
export async function blockChatUser(userId: string, blockedId: string) { if (!supabase) return; const { error } = await supabase.from("message_user_blocks").upsert({ blocker_id: userId, blocked_id: blockedId }, { onConflict: "blocker_id,blocked_id" }); if (error) throw error; }
export async function reportChatThread(threadId: string, userId: string, reportedUserId: string, reason: "spam" | "harassment" | "unsafe_content" | "other") { if (!supabase) return; const { error } = await supabase.from("message_thread_reports").upsert({ thread_id: threadId, reporter_id: userId, reported_user_id: reportedUserId, reason }, { onConflict: "thread_id,reporter_id" }); if (error) throw error; }

export async function searchChatDirectory(term = "", limit = 40): Promise<ChatContact[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc("search_chat_directory", { search_term: term, result_limit: limit });
  if (error) throw error;
  return (data ?? []).map((row: Record<string, unknown>) => ({ id: String(row.id), name: String(row.full_name ?? chatT("member")), handle: row.handle ? String(row.handle) : undefined, avatarUrl: row.avatar_url ? String(row.avatar_url) : undefined, relationship: row.relationship as ChatContact["relationship"], isFrequent: Boolean(row.is_frequent), lastContactedAt: row.last_contacted_at ? String(row.last_contacted_at) : undefined }));
}

export async function searchOwnChatMessages(term: string, limit = 30): Promise<ChatMessageSearchResult[]> {
  if (!supabase || term.trim().length < 2) return [];
  const { data, error } = await supabase.rpc("search_own_chat_messages", { search_term: term, result_limit: limit });
  if (error) throw error;
  return (data ?? []).map((row: Record<string, unknown>) => ({ messageId: String(row.message_id), threadId: String(row.thread_id), content: String(row.content ?? ""), createdAt: String(row.created_at) }));
}

export function subscribeToConversation(threadId: string, userId: string, onChange: (change: MessageChange) => void, onState: () => void, onConnection: (connected: boolean) => void) {
  if (!supabase || !threadId) return () => undefined;
  const client = supabase;
  const channel = client.channel(`conversation:${threadId}:${userId}`).on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `thread_id=eq.${threadId}` }, (payload) => {
    if (payload.eventType === "DELETE") { if (payload.old.id) onChange({kind:"delete",id:String(payload.old.id)}); }
    else if (payload.new.deleted_at) onChange({kind:"delete",id:String(payload.new.id)});
    else onChange({kind:"upsert",message:mapMessage(payload.new)});
  }).on("postgres_changes", { event: "*", schema: "public", table: "message_thread_user_state", filter: `user_id=eq.${userId}` }, (payload) => {
    if ((payload.new as Record<string,unknown>).thread_id === threadId || (payload.old as Record<string,unknown>).thread_id === threadId) onState();
  }).on("postgres_changes", {event:"*",schema:"public",table:"chat_message_hidden",filter:`user_id=eq.${userId}`},onState).subscribe((status) => onConnection(status === "SUBSCRIBED"));
  return () => { void client.removeChannel(channel); };
}

export function subscribeToThreadMessages(threadId: string, onMessage: (message: DirectMessage) => void) {
  return subscribeToConversation(threadId, "", change => { if (change.kind === "upsert") onMessage(change.message); }, () => undefined, () => undefined);
}

export function subscribeToUserThreads(userId: string, onChange: () => void, onConnection?: (connected: boolean) => void) {
  if (!supabase || !userId) return () => undefined;
  const client = supabase;
  const channel = client.channel(`thread-list:${userId}`).on("postgres_changes", { event: "*", schema: "public", table: "message_threads", filter: `user1_id=eq.${userId}` }, onChange).on("postgres_changes", { event: "*", schema: "public", table: "message_threads", filter: `user2_id=eq.${userId}` }, onChange).on("postgres_changes", { event: "*", schema: "public", table: "messages" }, onChange).on("postgres_changes", { event: "*", schema: "public", table: "message_thread_user_state", filter: `user_id=eq.${userId}` }, onChange).on("postgres_changes",{event:"*",schema:"public",table:"message_thread_members",filter:`user_id=eq.${userId}`},onChange).on("postgres_changes",{event:"*",schema:"public",table:"chat_message_hidden",filter:`user_id=eq.${userId}`},onChange).on("postgres_changes",{event:"*",schema:"public",table:"group_access_events",filter:`user_id=eq.${userId}`},onChange).subscribe(status => onConnection?.(status === "SUBSCRIBED"));
  return () => { void client.removeChannel(channel); };
}

function mapMessage(row: Record<string, unknown>): DirectMessage {
  return { storyReplyId: row.story_reply_id as string | undefined, attachments: Array.isArray(row.media_attachments) ? row.media_attachments as DirectMessage["attachments"] : undefined, id: row.id as string, threadId: row.thread_id as string, senderId: row.sender_id as string, receiverId: row.receiver_id as string | undefined, content: (row.content as string | null) ?? "", mediaUrl: row.media_url as string | undefined, mediaType: row.media_type as DirectMessage["mediaType"], messageType: (row.message_type as DirectMessage["messageType"]) ?? "text", location: isSharedLocation(row.location) ? row.location : undefined, createdAt: row.created_at as string, readAt: row.read_at as string | undefined, replyToId: row.reply_to_id as string | undefined, recalledAt: row.recalled_at as string | undefined, sharedPostId: row.shared_post_id as string | undefined };
}
