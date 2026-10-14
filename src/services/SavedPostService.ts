import { supabase } from "../lib/supabase";
import { getCommunityMediaSignedUrl } from "../data/community";
import { resolvePostMedia, type PostMediaItem } from "../utils/communityPostMedia";

export type SavedKind = "post" | "channel_post";
export type SavedPost = { kind?: SavedKind; channelId?: string; id: string; savedAt: string; status?: "ready" | "temporary" | "unavailable"; mediaStatus?: "temporary" | "unavailable"; authorRetry?: boolean; post: null | { id: string; title: string; body: string; authorId: string; authorName: string; avatar?: string; mediaItems: PostMediaItem[] } };
export type SavedCursor = { savedAt: string | null; id: string };
type Intent = { confirmed: boolean; desired: boolean; revision: number; uncertain: boolean; running?: Promise<void> };
const intents = new Map<string, Intent>();
const listeners = new Set<(userId: string, postId: string, saved: boolean, kind?: SavedKind) => void>();
const key = (userId: string, postId: string, kind: SavedKind = "post") => `${userId}:${kind}:${postId}`;
const versions = new Map<string,number>();
export function savedPostVersion(userId: string, postId: string, kind: SavedKind = "post") { return versions.get(key(userId,postId,kind)) ?? 0; }
const uuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
async function clientFor(userId: string) {
  if (!supabase || !uuid(userId)) throw new Error("Account unavailable");
  const { data, error } = await supabase.auth.getUser();
  if (error || data.user?.id !== userId) { savedDiagnostic("session", error); throw new Error("Account changed"); }
  return supabase;
}
function emit(userId: string, postId: string, saved: boolean, kind: SavedKind = "post") { const id=key(userId,postId,kind);versions.set(id,(versions.get(id) ?? 0)+1);listeners.forEach(listener => listener(userId, postId, saved, kind)); }
export function subscribeSavedPosts(listener: (userId: string, postId: string, saved: boolean, kind?: SavedKind) => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function savedPostState(userId: string, postId: string, fallback: boolean, kind: SavedKind = "post") { return intents.get(key(userId, postId, kind))?.desired ?? fallback; }
export async function loadSavedPostIds(userId: string, ids: string[]) {
  const client = await clientFor(userId);
  if (!ids.length) return new Set<string>();
  const { data, error } = await client.from("user_saves").select("content_id").eq("user_id", userId).eq("content_type", "post").in("content_id", ids);
  if (error) throw error;
  await clientFor(userId);
  return new Set((data ?? []).map(row => String(row.content_id)));
}
export function setSavedPost(userId: string, postId: string, desired: boolean, initial: boolean, kind: SavedKind = "post"): Promise<void> {
  if (!uuid(userId) || !postId || postId.length > 256 || (desired && kind === "post" && !uuid(postId))) return Promise.reject(new Error("Invalid bookmark"));
  const id = key(userId, postId, kind);
  let state = intents.get(id);
  if (!state) { state = { confirmed: initial, desired, revision: 0, uncertain: false }; intents.set(id, state); }
  state.desired = desired; state.revision++;
  emit(userId, postId, desired, kind);
  if (!state.running) {
    const current = state;
    current.running = (async () => {
      try {
        while (current.confirmed !== current.desired || current.uncertain) {
          const value = current.desired, revision = current.revision;
          try {
          const client = await clientFor(userId);
          if (value) {
            const { data, error } = await client.from(kind === "channel_post" ? "channel_posts" : "community_posts").select("id").eq("id", postId).maybeSingle();
            if (error || !data) throw error ?? new Error("Post unavailable");
          }
          const result = value
            ? await client.from("user_saves").upsert({ user_id: userId, content_type: kind, content_id: postId }, { onConflict: "user_id,content_type,content_id", ignoreDuplicates: true })
            : await client.from("user_saves").delete().eq("user_id", userId).eq("content_type", kind).eq("content_id", postId);
          if (result.error) throw result.error;
          await clientFor(userId);
          current.confirmed = value; current.uncertain = false;
          } catch(error) { if(current.revision!==revision){current.uncertain=true;continue;}throw error; }
        }
      } catch (error) {
        current.desired = current.confirmed;
        emit(userId, postId, current.confirmed, kind);
        throw error;
      } finally { current.running = undefined; emit(userId, postId, current.desired, kind); intents.delete(id); }
    })();
  }
  return state.running!;
}
export async function loadSavedPosts(userId: string, cursor?: SavedCursor, pageSize = 20): Promise<{ items: SavedPost[]; next?: SavedCursor }> {
  const client = await clientFor(userId);
  const size = Math.min(50, Math.max(1, pageSize));
  let query = client.from("user_saves").select("id,content_type,content_id,saved_at").eq("user_id", userId).in("content_type", ["post","channel_post"]).order("saved_at", { ascending: false, nullsFirst: false }).order("id", { ascending: false }).limit(size + 1);
  if (cursor) {
    if (!uuid(cursor.id) || (cursor.savedAt !== null && (!/^[\dTZ:+. -]+$/.test(cursor.savedAt) || !Number.isFinite(Date.parse(cursor.savedAt))))) throw new Error("Invalid cursor");
    query = cursor.savedAt === null
      ? query.is("saved_at", null).lt("id", cursor.id)
      : query.or(`saved_at.lt.${cursor.savedAt},and(saved_at.eq.${cursor.savedAt},id.lt.${cursor.id}),saved_at.is.null`);
  }
  const { data, error } = await query;
  if (error) { savedDiagnostic("bookmarks", error); throw error; }
  const rows = (data ?? []).slice(0, size);
  const items = await hydrateSavedRows(client, rows);
  await clientFor(userId);
  const last = rows[rows.length - 1];
  return { items, next: data && data.length > size && last ? { savedAt: last.saved_at, id: last.id } : undefined };
}

// Diagnostics deliberately contain no IDs, media references, content or tokens.
function savedDiagnostic(stage: string, error: unknown) {
  const code = (error as { code?: unknown } | null)?.code;
  console.warn("Saved load", { stage, code: typeof code === "string" && /^[A-Z0-9_]{1,32}$/.test(code) ? code : "REQUEST_FAILED" });
}
type SavedRow = { content_id: string; content_type: string; saved_at: string };
async function hydrateSavedRows(client: NonNullable<typeof supabase>, rows: SavedRow[]): Promise<SavedPost[]> {
  const ids = rows.filter(row => row.content_type !== "channel_post").map(row => String(row.content_id)).filter(uuid);
  const posts = ids.length ? await client.from("community_posts").select("id,user_id,content,media_urls").in("id", ids) : { data: [], error: null };
  if (posts.error) savedDiagnostic("hubPosts", posts.error);
  const byId = new Map((posts.data ?? []).map(post => [String(post.id), post]));
  const channelIds=rows.filter(row=>row.content_type==="channel_post").map(row=>String(row.content_id));
  const channelPosts=channelIds.length?await client.from("channel_posts").select("id,channel_id,author_id,content,media_urls").in("id",channelIds):{data:[],error:null};
  if(channelPosts.error)savedDiagnostic("channelPosts", channelPosts.error);
  const channelsById=new Map((channelPosts.data??[]).map(post=>[String(post.id),post]));
  const items = await Promise.all(rows.map(async row => {
    const id = String(row.content_id), kind: SavedKind = row.content_type === "channel_post" ? "channel_post" : "post";
    const post: any = kind==="channel_post"?channelsById.get(id):byId.get(id);
    const channelId: string|undefined=post?.channel_id;
    const readError = kind === "channel_post" ? channelPosts.error : posts.error;
    if (readError) return { id, kind, savedAt: row.saved_at, status: "temporary" as const, post: null };
    if (!post) return { id, kind, savedAt: row.saved_at, status: "unavailable" as const, post: null };
    try {
    const profile = await client.rpc("get_public_profile", { profile_id: post.user_id ?? post.author_id });
    if (profile.error) savedDiagnostic("author", profile.error);
    const author = profile.error ? undefined : Array.isArray(profile.data) ? profile.data[0] : profile.data;
    const content = String(post.content ?? "");
    const refs: string[] = Array.isArray(post.media_urls) ? post.media_urls.filter((ref: unknown): ref is string => typeof ref === "string") : [];
    let signingFailed = false;
    const mediaItems = await resolvePostMedia(refs, async ref => {
      if (/^(file|content):/.test(ref)) return {};
      try {
        if(ref.startsWith("storage://channel-media/")){const signed=await client.storage.from("channel-media").createSignedUrl(ref.slice("storage://channel-media/".length),600);if(signed.error)throw signed.error;return {imageUrl:signed.data.signedUrl};}
        return { imageUrl: ref.startsWith("storage://community-media/") ? await getCommunityMediaSignedUrl(ref.slice("storage://community-media/".length)) : /^https?:\/\//.test(ref) ? ref : undefined };
      } catch (error) { signingFailed = true; savedDiagnostic("media", error); throw error; }
    });
    const mediaStatus = signingFailed ? "temporary" as const : mediaItems.some(item => !item.uri) ? "unavailable" as const : undefined;
    return { id, kind, channelId, savedAt: row.saved_at, status: "ready" as const, mediaStatus, authorRetry: Boolean(profile.error), post: { id, title: "", body: content.startsWith("__peefit_body_v2__\n") ? content.slice("__peefit_body_v2__\n".length) : content, authorId: String(post.user_id ?? post.author_id), authorName: String(author?.full_name ?? ""), avatar: author?.avatar_url ?? undefined, mediaItems: mediaStatus ? [] : mediaItems } };
    } catch (error) { savedDiagnostic("item", error); return { id, kind, savedAt: row.saved_at, status: "temporary" as const, post: null }; }
  }));
  return items;
}

export async function reloadSavedPost(userId: string, id: string, kind: SavedKind = "post"): Promise<SavedPost | null> {
  const client = await clientFor(userId);
  const { data, error } = await client.from("user_saves").select("content_id,content_type,saved_at").eq("user_id", userId).eq("content_type", kind).eq("content_id", id).maybeSingle();
  if (error) { savedDiagnostic("bookmarkRetry", error); throw error; }
  const items = data ? await hydrateSavedRows(client, [data]) : [];
  await clientFor(userId);
  return items[0] ?? null;
}
