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

export type SocialState = { following: boolean; followerCount: number; friendStatus: FriendRequestStatus; friendRequestId?: string };
async function socialRpc(name: string, userId: string, args: Record<string, unknown>): Promise<SocialState> {
  if (!supabase) throw new Error("Account unavailable");
  const { data, error } = await supabase.rpc(name, { ...args, expected_user: userId });
  if (error) throw error;
  const { data: session, error: sessionError } = await supabase.auth.getUser();
  if (sessionError || session.user?.id !== userId) throw new Error("Account changed");
  return data as SocialState;
}
export function getSocialState(userId: string, targetId: string) {
  return socialRpc("get_peefit_social_state", userId, { target_id: targetId });
}
export async function setFollowing(userId: string, targetId: string, desired: boolean) {
  await socialRpc("set_peefit_follow", userId, { target_id: targetId, desired });
}
// Compatibility for deferred screens; active surfaces use serialized absolute intents.
export async function toggleFollow(userId: string, targetId: string) {
  const state = await getSocialState(userId, targetId);
  await setFollowing(userId, targetId, !state.following);
  return !state.following;
}
export function sendFriendRequest(userId: string, targetId: string) {
  return socialRpc("request_peefit_friend", userId, { target_id: targetId });
}
export function respondFriendRequest(requestId: string, userId: string, status: "accepted" | "declined") {
  return socialRpc("respond_peefit_friend", userId, { request_id: requestId, decision: status });
}
