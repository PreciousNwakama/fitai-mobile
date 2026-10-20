import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { AppState } from "react-native";
import { supabase } from "../lib/supabase";
import { mergeFollow, readSocialState, requestFollow, subscribeFollows } from "../services/FollowService";
import { respondFriendRequest, sendFriendRequest, type SocialState } from "../services/SocialService";

let subscriberId = 0;
export function useProfileSocial(owner: string | undefined, target: string) {
  const key = `${owner}:${target}`;
  const identity = useRef({ key, revision: 0 });
  if (identity.current.key !== key) identity.current = { key, revision: identity.current.revision + 1 };
  const scope = `${key}:${identity.current.revision}`;
  const current = useRef(scope); current.current = scope;
  const generation = useRef(0), mutation = useRef<string | undefined>(undefined);
  const [snapshot, setSnapshot] = useState<{ scope: string; state: SocialState }>();
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState<string>();
  const [, redraw] = useState(0);
  const active = Boolean(owner && owner !== target);
  const refresh = useCallback(async () => {
    if (!owner || owner === target || mutation.current === scope) return;
    const version = ++generation.current;
    try {
      const state = await readSocialState(owner, target);
      if (current.current === scope && version === generation.current) { setSnapshot({ scope, state }); setFailure(undefined); }
    } catch { if (current.current === scope && version === generation.current) setFailure(scope); }
  }, [owner, target, scope]);
  useFocusEffect(useCallback(() => { void refresh(); return () => { generation.current++; }; }, [refresh]));
  useEffect(() => subscribeFollows(account => { if (account === owner) redraw(value => value + 1); }), [owner]);
  useEffect(() => {
    if (!active || !supabase || !owner) return;
    let mounted = true;
    const refreshCurrent = () => { if (mounted && current.current === scope) void refresh(); };
    const channel = supabase.channel(`profile-social:${owner}:${target}:${++subscriberId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "friend_requests", filter: `requester_id=eq.${owner}` }, refreshCurrent)
      .on("postgres_changes", { event: "*", schema: "public", table: "friend_requests", filter: `recipient_id=eq.${owner}` }, refreshCurrent)
      .on("postgres_changes", { event: "*", schema: "public", table: "social_follows", filter: `follower_id=eq.${owner}` }, refreshCurrent)
      .subscribe(status => {
        if (!mounted || current.current !== scope) return;
        if (status === "SUBSCRIBED") refreshCurrent();
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") setFailure(scope);
      });
    const app = AppState.addEventListener("change", state => { if (state === "active") refreshCurrent(); });
    return () => { mounted = false; app.remove(); void supabase?.removeChannel(channel); };
  }, [active, owner, target, scope, refresh]);
  const state = snapshot?.scope === scope ? snapshot.state : undefined;
  const follow = state && owner ? mergeFollow(owner, target, state.following, state.followerCount) : undefined;
  const followAction = () => {
    if (!owner || !state || !follow) return;
    setFailure(undefined);
    requestFollow(owner, target, state.following, !follow.following, () => { if (current.current === scope) setFailure(scope); });
  };
  const friendAction = async (decision?: "accepted" | "declined") => {
    if (!owner || !state || mutation.current === scope) return;
    mutation.current = scope; generation.current++; setBusy(scope); setFailure(undefined);
    const previous = state;
    if (!decision) setSnapshot({ scope, state: { ...state, friendStatus: "pending_sent" } });
    try {
      const next = decision && state.friendRequestId ? await respondFriendRequest(state.friendRequestId, owner, decision) : await sendFriendRequest(owner, target);
      if (current.current === scope) setSnapshot({ scope, state: next });
    } catch { if (current.current === scope) { setSnapshot({ scope, state: previous }); setFailure(scope); } }
    finally { if (mutation.current === scope) mutation.current = undefined; if (current.current === scope) setBusy(undefined); }
  };
  return { state, follow, followAction, friendAction, refresh, error: failure === scope, busy: busy === scope, ready: Boolean(state) };
}
