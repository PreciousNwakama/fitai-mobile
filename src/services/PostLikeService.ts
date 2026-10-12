import { supabase } from "../lib/supabase";
import { CommentLikeIntents, type CommentLike } from "../utils/commentLikes";

const listeners = new Set<(owner: string) => void>();
const controllers = new Map<string, CommentLikeIntents>();
const versions = new Map<string, number>();
const failures = new Map<string, () => void>();
export function subscribePostLikes(callback: (owner: string) => void) { listeners.add(callback); return () => { listeners.delete(callback); }; }
export function postLikeVersion(owner: string) { return versions.get(owner) ?? 0; }
function controller(owner: string) {
  let value = controllers.get(owner);
  if (!value) {
    value = new CommentLikeIntents(() => { versions.set(owner, postLikeVersion(owner) + 1); listeners.forEach(callback => callback(owner)); }, () => failures.get(owner)?.());
    controllers.set(owner, value);
  }
  return value;
}
export function mergePostLikes<T extends CommentLike>(owner: string, posts: T[]) { return controller(owner).merge(posts); }
export async function readPostLikes(owner: string, ids: string[]) {
  await verify(owner);
  if (!ids.length) return new Map<string, { liked: boolean; likes: number }>();
  const version = postLikeVersion(owner);
  const unique = [...new Set(ids)];
  const values: Array<readonly [string, { liked: boolean; likes: number }]> = [];
  for (let offset = 0; offset < unique.length; offset += 100) {
    const { data, error } = await supabase!.rpc("get_post_likes", { post_ids: unique.slice(offset, offset + 100) });
    if (error) throw error;
    for (const row of data ?? []) values.push([String(row.id), { liked: Boolean(row.liked), likes: Number(row.likes) }]);
  }
  await verify(owner);
  if (version === postLikeVersion(owner)) values.forEach(([id]) => { if (!controller(owner).merge([{ id }])[0].likePending) controller(owner).forget(id); });
  return new Map(values);
}
async function verify(owner: string) {
  if (!supabase) throw new Error("Account unavailable");
  const { data, error } = await supabase.auth.getUser();
  if (error || data.user?.id !== owner) throw new Error("Account changed");
}
export function requestPostLike(owner: string, post: CommentLike, desired: boolean, onFailure: () => void) {
  const state = controller(owner);
  failures.set(owner, onFailure);
  state.request(post, desired, async (id, liked) => {
      await verify(owner);
      const result = liked
        ? await supabase!.from("community_likes").upsert({ post_id: id, user_id: owner }, { onConflict: "post_id,user_id", ignoreDuplicates: true })
        : await supabase!.from("community_likes").delete().eq("post_id", id).eq("user_id", owner);
      if (result.error) throw result.error;
      await verify(owner);
  });
}
