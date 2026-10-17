import {listenGroupRevocation} from "../services/GroupManagementService";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { supabase } from "../lib/supabase";
import { loadChatGroup, type ChatGroup, type ChatGroupMember } from "../services/ChatCreationService";
import { loadPublicChatProfile } from "../services/MessagingService";

// Retain former senders' identities without counting them as active members.
// Each effect owns its channel, including remounts while removal is pending.
let subscriptionInstance = 0;
export function useGroupConversation(threadId: string, userId: string | undefined, enabled: boolean, senderIds: string[]) {
  const scope = JSON.stringify([userId, threadId, enabled]);
  const [value, setValue] = useState<{scope:string;group:ChatGroup|null;identities:Record<string,ChatGroupMember>}>({scope:"",group:null,identities:{}});
  const refreshRef = useRef<() => void>(() => undefined);
  const sendersRef = useRef(senderIds); sendersRef.current = senderIds;
  const senderKey = [...new Set(senderIds)].sort().join(",");
  useEffect(() => {
    if (!enabled || !userId) return;
    let active = true, loading = false, again = false;
    let identities: Record<string,ChatGroupMember> = {};
    let group: ChatGroup | null = null;
    const key = `peefit:group-identities:v1:${userId}:${threadId}`;
    const unrevoked=listenGroupRevocation(userId,threadId,async()=>{group=null;identities={};setValue({scope,group:null,identities:{}});active=false;await AsyncStorage.removeItem(key);});
    const publish = () => { if (active) setValue({scope,group,identities:{...identities}}); };
    const refresh = async () => {
      if (!active) return;
      if (loading) { again = true; return; }
      loading = true;
      try {
        const next = await loadChatGroup(threadId);
        if (!active) return;
        if(!next){group=null;identities={};publish();await AsyncStorage.removeItem(key);return;}
        group = next;
        for (const member of next?.members ?? []) identities[member.id] = member;
        publish();
        const missing = [...new Set(sendersRef.current)].filter(id => !identities[id]);
        await Promise.all(missing.map(async id => {
          const profile = await loadPublicChatProfile(id).catch(() => null);
          if (active && profile) identities[id] = {...profile,role:"member"};
        }));
        if (active) {
          publish();
          await AsyncStorage.setItem(key, JSON.stringify(identities)).catch(() => undefined);
        }
      } catch { /* Keep the last successful roster during recovery. */ }
      finally { loading = false; if (again && active) { again = false; void refresh(); } }
    };
    refreshRef.current = () => { void refresh(); };
    void AsyncStorage.getItem(key).then(saved => {
      if (!active || !saved) return;
      try {
        const cached = JSON.parse(saved);
        for (const [id, member] of Object.entries(cached)) {
          if (!identities[id] && member && typeof member === "object" && "id" in member && member.id === id && "name" in member && typeof member.name === "string") identities[id] = member as ChatGroupMember;
        }
        publish();
      } catch { /* Ignore corrupt optional identity cache. */ }
    }).finally(() => { if (active) void refresh(); });
    const foreground = AppState.addEventListener("change", state => { if (state === "active") void refresh(); });
    const interval = setInterval(() => { if (AppState.currentState === "active") void refresh(); }, 30000);
    const channel = supabase?.channel(`group-roster:${userId}:${threadId}:${++subscriptionInstance}`)
      .on("postgres_changes", {event:"*",schema:"public",table:"message_thread_members",filter:`thread_id=eq.${threadId}`}, () => { void refresh(); })
      .on("postgres_changes", {event:"UPDATE",schema:"public",table:"message_threads",filter:`id=eq.${threadId}`}, () => { void refresh(); })
      .subscribe(status => { if (status === "SUBSCRIBED") void refresh(); });
    return () => { unrevoked(); active = false; refreshRef.current = () => undefined; foreground.remove(); clearInterval(interval); if (channel) void supabase?.removeChannel(channel); };
  }, [scope, threadId, userId, enabled]);
  useFocusEffect(useCallback(() => { refreshRef.current(); }, [scope]));
  useEffect(() => { refreshRef.current(); }, [scope, senderKey]);
  return value.scope === scope ? value : {group:null,identities:{} as Record<string,ChatGroupMember>};
}
