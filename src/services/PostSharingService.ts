import { supabase } from "../lib/supabase";
import { getOrCreateDirectThread, loadDirectThreads, sendDirectMessage } from "./MessagingService";

export type ShareRecipient = { id: string; name: string; handle?: string; avatarUrl?: string; source: "friend" | "recent" };

async function profileFor(id: string) {
  const { data } = await supabase!.rpc("get_public_profile", { profile_id: id });
  const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | undefined;
  return { id, name: String(row?.full_name ?? "Peefit member"), handle: row?.handle ? String(row.handle) : undefined, avatarUrl: row?.avatar_url ? String(row.avatar_url) : undefined };
}

export async function loadShareRecipients(userId: string): Promise<ShareRecipient[]> {
  if (!supabase || !userId) return [];
  const [{ data: requests, error }, threads] = await Promise.all([
    supabase.from("friend_requests").select("requester_id,recipient_id").eq("status", "accepted").or(`requester_id.eq.${userId},recipient_id.eq.${userId}`),
    loadDirectThreads(userId)
  ]);
  if (error) throw error;
  const friendIds = (requests ?? []).map((row) => String(row.requester_id === userId ? row.recipient_id : row.requester_id));
  const recentIds = threads.filter((thread) => thread.threadType === "private" && thread.otherUserId).map((thread) => thread.otherUserId);
  const ids = Array.from(new Set([...friendIds, ...recentIds])).filter((id) => id !== userId);
  const profiles = await Promise.all(ids.map(profileFor));
  const friendSet = new Set(friendIds);
  return profiles.map((profile) => ({ ...profile, source: (friendSet.has(profile.id) ? "friend" : "recent") as ShareRecipient["source"] })).sort((a, b) => Number(b.source === "friend") - Number(a.source === "friend") || a.name.localeCompare(b.name));
}

export async function sharePostWithRecipients(input: { postId: string; senderId: string; recipientIds: string[] }) {
  const unique = Array.from(new Set(input.recipientIds)).filter((id) => id && id !== input.senderId);
  const results = await Promise.allSettled(unique.map(async (recipientId) => {
    const threadId = await getOrCreateDirectThread(input.senderId, recipientId);
    if (!threadId) throw new Error("Conversation could not be created.");
    await sendDirectMessage({ threadId, senderId: input.senderId, receiverId: recipientId, sharedPostId: input.postId });
    return recipientId;
  }));
  return { sent: results.filter((result) => result.status === "fulfilled").length, failed: results.filter((result) => result.status === "rejected").length };
}

export async function addPostToStory(input: { postId: string; userId: string; audienceScope: string; mediaType?: "image" | "video" }) {
  if (!supabase) throw new Error("Story sharing is unavailable.");
  const { error } = await supabase.from("community_stories").insert({ user_id: input.userId, media_type: input.mediaType ?? "image", media_url: null, shared_post_id: input.postId, caption: "Shared a post", audience_scope: input.audienceScope, expires_at: new Date(Date.now() + 86400000).toISOString() });
  if (error) throw error;
}
