import {useEffect} from "react";
import {Alert,AppState} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {supabase} from "../lib/supabase";
import {claimGroupAccessNotice,revokeLocalGroup} from "../services/GroupManagementService";
import {chatT} from "../utils/chatLocalization";
// Reconcile revocations even when no conversation is mounted, including restart.
// Each effect owns its channel, including remounts while removal is pending.
let subscriptionInstance = 0;
export function useGroupRevocations(userId?:string){
 useEffect(()=>{if(!userId||!supabase)return;const client=supabase;let active=true,busy=false,again=false;
 const refresh=async()=>{if(!active)return;if(busy){again=true;return;}busy=true;
  try{const {data,error}=await client.from("group_access_events").select("thread_id,revoked_at").eq("user_id",userId);if(error)throw error;
   for(const event of data??[]){if(!active)return;const key=`peefit:group-revoked:v1:${userId}:${event.thread_id}`;if(await AsyncStorage.getItem(key)===event.revoked_at)continue;const unsent=await revokeLocalGroup(userId,event.thread_id);await AsyncStorage.setItem(key,event.revoked_at);if(active&&unsent&&claimGroupAccessNotice(userId,event.thread_id))Alert.alert(chatT("groupAccessLost"),chatT("groupDraftDiscarded"));}
  }catch{/* Never infer lost membership from connectivity failures. Retry on recovery. */}
  finally{busy=false;if(again&&active){again=false;void refresh();}}
 };
 void refresh();const foreground=AppState.addEventListener("change",state=>{if(state==="active")void refresh();});const interval=setInterval(()=>{if(AppState.currentState==="active")void refresh();},30000);
 const channel=client.channel(`group-revocations:${userId}:${++subscriptionInstance}`).on("postgres_changes",{event:"*",schema:"public",table:"group_access_events",filter:`user_id=eq.${userId}`},()=>void refresh()).subscribe(status=>{if(status==="SUBSCRIBED")void refresh();});
 return()=>{active=false;foreground.remove();clearInterval(interval);void client.removeChannel(channel);};
 },[userId]);
}
