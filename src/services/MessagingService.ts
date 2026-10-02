import { supabase } from "../lib/supabase";
import { isSharedLocation, type SharedLocation } from "./LocationSharingService";
import { loadCommunityPosts, type CommunityPost } from "../data/community";

export type DirectThread = {
  id: string;
  otherUserId: string;
  threadType: "private" | "group" | "archived";
  title?: string;
  avatarUrl?: string;
  handle?: string;
  lastMessage?: string;
  lastMessageAt: string;
  unread: number;
};

export type DirectMessage = {
  id: string;
  threadId: string;
  senderId: string;
  receiverId?: string;
  content: string;
  mediaUrl?: string;
  mediaType?: "image" | "video" | "file" | "voice";
  messageType: "text" | "image" | "video" | "location" | "shared_post";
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
  return row ? { id: profileId, name: (row.full_name as string | null) || "Peefit member", handle: row.handle as string | undefined, avatarUrl: row.avatar_url as string | undefined } : null;
}

export function isUuid(value: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }

function orderUsers(a: string, b: string) { return a < b ? [a, b] : [b, a]; }

export async function getOrCreateDirectThread(userId: string, otherUserId: string) {
  if (!supabase || !userId || !otherUserId || userId === otherUserId) return null;
  const [user1, user2] = orderUsers(userId, otherUserId);
  const { data: existing, error: findError } = await supabase.from("message_threads").select("id,user1_id,user2_id").eq("user1_id", user1).eq("user2_id", user2).maybeSingle<{ id: string; user1_id: string; user2_id: string }>();
  if (findError) throw findError;
  if (existing) return existing.id;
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
  if (!supabase || !userId) return [];
  const memberFilter = `user1_id.eq.${userId},user2_id.eq.${userId}`;
  const result = await supabase.from("message_threads").select("id,user1_id,user2_id,last_message_at,thread_type,title,avatar_url").or(memberFilter).order("last_message_at", { ascending: false });
  let rows: Array<Record<string, unknown>>;
  if (result.error) {
    const legacy = await supabase.from("message_threads").select("id,user1_id,user2_id,last_message_at").or(memberFilter).order("last_message_at", { ascending: false });
    if (legacy.error) throw legacy.error;
    rows = (legacy.data ?? []).map((row) => ({ ...row, thread_type: "private", title: null, avatar_url: null }));
  } else rows = (result.data ?? []) as Array<Record<string, unknown>>;
  const threads = await Promise.all((rows ?? []).map(async (row) => {
    const threadType = (row.thread_type as DirectThread["threadType"]) ?? "private";
    const otherUserId = threadType === "private" ? (row.user1_id === userId ? row.user2_id : row.user1_id) : "";
    const [{ data: latest }, { count: unread }, liveProfile] = await Promise.all([
      loadLatestThreadMessage(row.id as string),
      threadType === "private" ? supabase!.from("messages").select("id", { count: "exact", head: true }).eq("thread_id", row.id).eq("receiver_id", userId).is("read_at", null) : Promise.resolve({ count: 0 }),
      threadType === "private" ? loadPublicChatProfile(otherUserId as string) : Promise.resolve(null)
    ]);
    return { id: row.id as string, otherUserId: otherUserId as string, threadType, title: liveProfile?.name ?? row.title as string | undefined, avatarUrl: liveProfile?.avatarUrl ?? row.avatar_url as string | undefined, handle: liveProfile?.handle, lastMessage: latest?.message_type === "location" ? "Shared a location" : latest?.message_type === "shared_post" ? "Shared a post" : latest?.content ?? undefined, lastMessageAt: (latest?.created_at as string | undefined) ?? (row.last_message_at as string), unread: unread ?? 0 };
  }));
  return threads;
}

async function loadLatestThreadMessage(threadId: string) {
  const rich = await supabase!.from("messages").select("content,message_type,created_at").eq("thread_id", threadId).is("deleted_at", null).order("created_at", { ascending: false }).limit(1).maybeSingle<{ content: string | null; message_type: string | null; created_at: string }>();
  if (!rich.error) return rich;
  const legacy = await supabase!.from("messages").select("content,created_at").eq("thread_id", threadId).order("created_at", { ascending: false }).limit(1).maybeSingle<{ content: string | null; created_at: string }>();
  return { ...legacy, data: legacy.data ? { ...legacy.data, message_type: "text" } : null };
}

export async function loadDirectMessages(threadId: string): Promise<DirectMessage[]> {
  if (!supabase || !threadId) return [];
  const rich = await supabase.from("messages").select("id,thread_id,sender_id,receiver_id,content,media_url,media_type,message_type,location,created_at,read_at,reply_to_id,recalled_at,shared_post_id").eq("thread_id", threadId).is("deleted_at", null).order("created_at", { ascending: true });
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

export async function sendDirectMessage(input: { threadId: string; senderId: string; receiverId?: string; content?: string; mediaUrl?: string; mediaType?: DirectMessage["mediaType"]; messageType?: DirectMessage["messageType"]; location?: SharedLocation; replyToId?: string; sharedPostId?: string }) {
  if (!supabase) return null;
  const content = input.content?.trim() || null;
  if (!content && !input.mediaUrl && !input.location && !input.sharedPostId) throw new Error("Message cannot be empty.");
  const messageType = input.sharedPostId ? "shared_post" : input.location ? "location" : input.messageType ?? (input.mediaType === "video" ? "video" : input.mediaType === "image" ? "image" : "text");
  let result = await supabase.from("messages").insert({ thread_id: input.threadId, sender_id: input.senderId, receiver_id: input.receiverId ?? null, content, media_url: input.mediaUrl ?? null, media_type: input.mediaType ?? null, message_type: messageType, location: input.location ?? null, reply_to_id: input.replyToId ?? null, shared_post_id: input.sharedPostId ?? null }).select("id,thread_id,sender_id,receiver_id,content,media_url,media_type,message_type,location,created_at,read_at,reply_to_id,recalled_at,shared_post_id").single();
  if (result.error && !input.replyToId) result = await supabase.from("messages").insert({ thread_id: input.threadId, sender_id: input.senderId, receiver_id: input.receiverId ?? null, content, media_url: input.mediaUrl ?? null, media_type: input.mediaType ?? null, message_type: messageType, location: input.location ?? null }).select("id,thread_id,sender_id,receiver_id,content,media_url,media_type,message_type,location,created_at,read_at").single() as typeof result;
  if (result.error) throw result.error;
  await supabase.from("message_threads").update({ last_message_at: new Date().toISOString() }).eq("id", input.threadId);
  return mapMessage(result.data);
}

export async function deleteDirectMessage(messageId: string) {
  if (!supabase) return;
  const { error } = await supabase.from("messages").update({ deleted_at: new Date().toISOString() }).eq("id", messageId);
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
  const { error } = await supabase.from("messages").update({ read_at: new Date().toISOString() }).eq("thread_id", threadId).eq("receiver_id", userId).is("read_at", null);
  if (error) throw error;
}

export function subscribeToThreadMessages(threadId: string, onMessage: (message: DirectMessage) => void) {
  if (!supabase || !threadId) return () => undefined;
  const client = supabase;
  const channel = client.channel(`messages:${threadId}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `thread_id=eq.${threadId}` }, (payload) => onMessage(mapMessage(payload.new))).subscribe();
  return () => { void client.removeChannel(channel); };
}

export function subscribeToUserThreads(userId: string, onChange: () => void) {
  if (!supabase || !userId) return () => undefined;
  const client = supabase;
  const channel = client.channel(`thread-list:${userId}`).on("postgres_changes", { event: "*", schema: "public", table: "message_threads", filter: `user1_id=eq.${userId}` }, onChange).on("postgres_changes", { event: "*", schema: "public", table: "message_threads", filter: `user2_id=eq.${userId}` }, onChange).on("postgres_changes", { event: "*", schema: "public", table: "messages" }, onChange).subscribe();
  return () => { void client.removeChannel(channel); };
}

function mapMessage(row: Record<string, unknown>): DirectMessage {
  return { id: row.id as string, threadId: row.thread_id as string, senderId: row.sender_id as string, receiverId: row.receiver_id as string | undefined, content: (row.content as string | null) ?? "", mediaUrl: row.media_url as string | undefined, mediaType: row.media_type as DirectMessage["mediaType"], messageType: (row.message_type as DirectMessage["messageType"]) ?? "text", location: isSharedLocation(row.location) ? row.location : undefined, createdAt: row.created_at as string, readAt: row.read_at as string | undefined, replyToId: row.reply_to_id as string | undefined, recalledAt: row.recalled_at as string | undefined, sharedPostId: row.shared_post_id as string | undefined };
}
