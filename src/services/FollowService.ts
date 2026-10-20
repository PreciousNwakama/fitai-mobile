import { getSocialState, setFollowing } from "./SocialService";
import { CommentLikeIntents } from "../utils/commentLikes";

const listeners = new Set<(owner: string) => void>();
const entries = new Map<string, CommentLikeIntents>();
const versions = new Map<string, number>();
const failures = new Map<string, () => void>();
const confirmed = new Map<string, boolean>();
export function subscribeFollows(callback: (owner: string) => void) { listeners.add(callback); return () => { listeners.delete(callback); }; }
function controller(owner: string, target: string) {
  const key = `${owner}:${target}`;
  let value = entries.get(key);
  if (!value) {
    value = new CommentLikeIntents(() => { versions.set(owner, (versions.get(owner) ?? 0) + 1); listeners.forEach(callback => callback(owner)); }, () => failures.get(key)?.());
    entries.set(key, value);
  }
  return value;
}
export function mergeFollow(owner: string, target: string, following: boolean, followers = 0) {
  const base = confirmed.get(`${owner}:${target}`) ?? following;
  const state = controller(owner, target).merge([{ id: target, liked: base, likes: followers + Number(base) - Number(following) }])[0];
  return { following: Boolean(state.liked), followers: state.likes ?? followers, pending: state.likePending };
}
export async function readSocialState(owner: string, target: string) {
  const version = versions.get(owner) ?? 0;
  const state = await getSocialState(owner, target);
  if (version === (versions.get(owner) ?? 0) && !mergeFollow(owner, target, state.following).pending) {
    controller(owner, target).forget(target);
    confirmed.set(`${owner}:${target}`, state.following);
    versions.set(owner, version + 1);
    listeners.forEach(callback => callback(owner));
  }
  return state;
}
export function requestFollow(owner: string, target: string, following: boolean, desired: boolean, onFailure: () => void) {
  failures.set(`${owner}:${target}`, onFailure);
  const current = mergeFollow(owner, target, following).following;
  controller(owner, target).request({ id: target, liked: current }, desired, async (id, value) => {
    await setFollowing(owner, id, value);
  });
}
