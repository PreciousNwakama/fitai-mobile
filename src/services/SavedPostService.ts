import { supabase } from "../lib/supabase";
import { getCommunityMediaSignedUrl } from "../data/community";
import { resolvePostMedia, type PostMediaItem } from "../utils/communityPostMedia";

export type SavedPost = { id: string; savedAt: string; post: null | { id: string; title: string; body: string; authorId: string; authorName: string; avatar?: string; mediaItems: PostMediaItem[] } };
export type SavedCursor = { savedAt: string | null; id: string };
type Intent = { confirmed: boolean; desired: boolean; running?: Promise<void> };
const intents = new Map<string, Intent>();
const listeners = new Set<(userId: string, postId: string, saved: boolean) => void>();
const key = (userId: string, postId: string) => `${userId}:${postId}`;
const uuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
async function clientFor(userId: string) {
  if (!supabase || !uuid(userId)) throw new Error("Account unavailable");
  const { data, error } = await supabase.auth.getUser();
  if (error || data.user?.id !== userId) throw new Error("Account changed");
  return supabase;
}
function emit(userId: string, postId: string, saved: boolean) { listeners.forEach(listener => listener(userId, postId, saved)); }
export function subscribeSavedPosts(listener: (userId: string, postId: string, saved: boolean) => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function savedPostState(userId: string, postId: string, fallback: boolean) { return intents.get(key(userId, postId))?.desired ?? fallback; }
export async function loadSavedPostIds(userId: string, ids: string[]) {
  const client = await clientFor(userId);
  if (!ids.length) return new Set<string>();
  const { data, error } = await client.from("user_saves").select("content_id").eq("user_id", userId).eq("content_type", "post").in("content_id", ids);
  if (error) throw error;
  await clientFor(userId);
  return new Set((data ?? []).map(row => String(row.content_id)));
}
export function setSavedPost(userId: string, postId: string, desired: boolean, initial: boolean): Promise<void> {
  if (!uuid(userId) || !postId || postId.length > 256 || (desired && !uuid(postId))) return Promise.reject(new Error("Invalid bookmark"));
  const id = key(userId, postId);
  let state = intents.get(id);
  if (!state) { state = { confirmed: initial, desired }; intents.set(id, state); }
  state.desired = desired;
  emit(userId, postId, desired);
  if (!state.running) {
    const current = state;
    current.running = (async () => {
      try {
        while (current.confirmed !== current.desired) {
          const value = current.desired;
          const client = await clientFor(userId);
          if (value) {
            const { data, error } = await client.from("community_posts").select("id").eq("id", postId).maybeSingle();
            if (error || !data) throw error ?? new Error("Post unavailable");
          }
          const result = value
            ? await client.from("user_saves").upsert({ user_id: userId, content_type: "post", content_id: postId }, { onConflict: "user_id,content_type,content_id", ignoreDuplicates: true })
            : await client.from("user_saves").delete().eq("user_id", userId).eq("content_type", "post").eq("content_id", postId);
          if (result.error) throw result.error;
          await clientFor(userId);
          current.confirmed = value;
        }
      } catch (error) {
        current.desired = current.confirmed;
        emit(userId, postId, current.confirmed);
        throw error;
      } finally { current.running = undefined; emit(userId, postId, current.desired); intents.delete(id); }
    })();
  }
  return state.running!;
}
export async function loadSavedPosts(userId: string, cursor?: SavedCursor, pageSize = 20): Promise<{ items: SavedPost[]; next?: SavedCursor }> {
  const client = await clientFor(userId);
  const size = Math.min(50, Math.max(1, pageSize));
  let query = client.from("user_saves").select("id,content_id,saved_at").eq("user_id", userId).eq("content_type", "post").order("saved_at", { ascending: false, nullsFirst: false }).order("id", { ascending: false }).limit(size + 1);
  if (cursor) {
    if (!uuid(cursor.id) || (cursor.savedAt !== null && (!/^[\dTZ:+. -]+$/.test(cursor.savedAt) || !Number.isFinite(Date.parse(cursor.savedAt))))) throw new Error("Invalid cursor");
    query = cursor.savedAt === null
      ? query.is("saved_at", null).lt("id", cursor.id)
      : query.or(`saved_at.lt.${cursor.savedAt},and(saved_at.eq.${cursor.savedAt},id.lt.${cursor.id}),saved_at.is.null`);
  }
  const { data, error } = await query;
  if (error) throw error;
  const rows = (data ?? []).slice(0, size);
  const ids = rows.map(row => String(row.content_id)).filter(uuid);
  const posts = ids.length ? await client.from("community_posts").select("id,user_id,content,media_urls").in("id", ids) : { data: [], error: null };
  if (posts.error) throw posts.error;
  const byId = new Map((posts.data ?? []).map(post => [String(post.id), post]));
  const items = await Promise.all(rows.map(async row => {
    const id = String(row.content_id), post = byId.get(id);
    if (!post) return { id, savedAt: row.saved_at, post: null };
    const profile = await client.rpc("get_public_profile", { profile_id: post.user_id });
    if (profile.error) throw profile.error;
    const author = Array.isArray(profile.data) ? profile.data[0] : profile.data;
    const content = String(post.content ?? "");
    const mediaItems = await resolvePostMedia(Array.isArray(post.media_urls) ? post.media_urls.filter((ref): ref is string => typeof ref === "string") : [], async ref => ({ imageUrl: ref.startsWith("storage://community-media/") ? await getCommunityMediaSignedUrl(ref.slice("storage://community-media/".length)) : ref }));
    if (mediaItems.some(item => !item.uri)) throw new Error("Media unavailable");
    return { id, savedAt: row.saved_at, post: { id, title: "", body: content.startsWith("__peefit_body_v2__\n") ? content.slice("__peefit_body_v2__\n".length) : content, authorId: String(post.user_id), authorName: String(author?.full_name ?? ""), avatar: author?.avatar_url ?? undefined, mediaItems } };
  }));
  await clientFor(userId);
  const last = rows[rows.length - 1];
  return { items, next: data && data.length > size && last ? { savedAt: last.saved_at, id: last.id } : undefined };
}
