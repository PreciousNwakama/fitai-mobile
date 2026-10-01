import { supabase } from "../lib/supabase";

export type FriendRequestStatus = "none" | "pending_sent" | "pending_received" | "accepted" | "declined";

export type SocialConnection = { id: string; name: string; handle?: string; avatarUrl?: string; isCreator: boolean; isVerified: boolean };

export async function loadSocialConnections(userId: string) {
  if (!supabase || !userId) return { followers: [] as SocialConnection[], following: [] as SocialConnection[], subscribers: [] as SocialConnection[] };
  const [{ data: followerRows, error: followerError }, { data: followingRows, error: followingError }] = await Promise.all([
    supabase.from("social_follows").select("follower_id").eq("following_id", userId).eq("status", "following").order("created_at", { ascending: false }),
    supabase.from("social_follows").select("following_id").eq("follower_id", userId).eq("status", "following").order("created_at", { ascending: false })
  ]);
  if (followerError) throw followerError;
  if (followingError) throw followingError;
  const loadProfiles = async (ids: string[]) => Promise.all(ids.map(async (id) => {
    const { data } = await supabase!.rpc("get_public_profile", { profile_id: id });
    const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | undefined;
    return { id, name: String(row?.full_name ?? "Peefit member"), handle: row?.handle ? String(row.handle) : undefined, avatarUrl: row?.avatar_url ? String(row.avatar_url) : undefined, isCreator: Boolean(row?.is_creator), isVerified: Boolean(row?.is_verified) } satisfies SocialConnection;
  }));
  const [followers, following] = await Promise.all([loadProfiles((followerRows ?? []).map((row) => String(row.follower_id))), loadProfiles((followingRows ?? []).map((row) => String(row.following_id)))]);
  return { followers, following, subscribers: [] as SocialConnection[] };
}

export async function getSocialState(userId: string, targetId: string) {
  if (!supabase || !userId || !targetId || userId === targetId) return { following: false, friendStatus: "none" as FriendRequestStatus, friendRequestId: undefined as string | undefined };
  const [{ data: follow }, { data: requests }] = await Promise.all([
    supabase.from("social_follows").select("status").eq("follower_id", userId).eq("following_id", targetId).maybeSingle<{ status: string }>(),
    supabase.from("friend_requests").select("id,requester_id,recipient_id,status").or(`and(requester_id.eq.${userId},recipient_id.eq.${targetId}),and(requester_id.eq.${targetId},recipient_id.eq.${userId})`).order("created_at", { ascending: false }).limit(1)
  ]);
  const request = requests?.[0] as { id: string; requester_id: string; recipient_id: string; status: string } | undefined;
  const friendStatus: FriendRequestStatus = request?.status === "accepted" ? "accepted" : request?.status === "pending" ? (request.requester_id === userId ? "pending_sent" : "pending_received") : request?.status === "declined" ? "declined" : "none";
  return { following: follow?.status === "following", friendStatus, friendRequestId: request?.id };
}

export async function toggleFollow(userId: string, targetId: string) {
  if (!supabase || userId === targetId) return false;
  const { data: existing, error: lookupError } = await supabase.from("social_follows").select("follower_id").eq("follower_id", userId).eq("following_id", targetId).maybeSingle();
  if (lookupError) throw lookupError;
  if (existing) {
    const { error } = await supabase.from("social_follows").delete().eq("follower_id", userId).eq("following_id", targetId);
    if (error) throw error;
    return false;
  }
  const { error } = await supabase.from("social_follows").insert({ follower_id: userId, following_id: targetId, status: "following" });
  if (error) throw error;
  return true;
}

export async function sendFriendRequest(userId: string, targetId: string) {
  if (!supabase || userId === targetId) return;
  const { error } = await supabase.from("friend_requests").upsert({ requester_id: userId, recipient_id: targetId, status: "pending", updated_at: new Date().toISOString() }, { onConflict: "requester_id,recipient_id" });
  if (error) throw error;
}

export async function respondFriendRequest(requestId: string, userId: string, status: "accepted" | "declined") {
  if (!supabase) return;
  const { error } = await supabase.from("friend_requests").update({ status, updated_at: new Date().toISOString() }).eq("id", requestId).eq("recipient_id", userId);
  if (error) throw error;
}
