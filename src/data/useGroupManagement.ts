import {useCallback,useEffect,useRef,useState} from "react";
import {useFocusEffect,useNavigation} from "@react-navigation/native";
import type {NativeStackNavigationProp} from "@react-navigation/native-stack";
import {Alert,AppState} from "react-native";
import {useAuth} from "./auth";
import {supabase} from "../lib/supabase";
import type {RootStackParamList} from "../navigation";
import {claimGroupAccessNotice,loadGroupManagement,revokeLocalGroup,type GroupManagement} from "../services/GroupManagementService";
import {chatT} from "../utils/chatLocalization";
// Each effect owns its channel, including remounts while removal is pending.
let subscriptionInstance = 0;
export function useGroupManagement(threadId:string,enabled=true){
 const {user}=useAuth(),navigation=useNavigation<NativeStackNavigationProp<RootStackParamList>>();const scope=JSON.stringify([user?.id,threadId,enabled]);
 const [value,setValue]=useState<{scope:string;data?:GroupManagement;error:boolean}>({scope:"",error:false});const refreshRef=useRef<()=>void>(()=>undefined);
 useEffect(()=>{if(!enabled||!user?.id)return;let active=true,busy=false,again=false,revoked=false;
 const load=async()=>{if(!active||revoked)return;if(busy){again=true;return;}busy=true;
  try{const data=await loadGroupManagement(threadId);if(active)setValue({scope,data,error:false});}
  catch(error){if(active&&error&&typeof error==="object"&&"code" in error&&error.code==="42501"){
   revoked=true;setValue({scope,error:true});try{await revokeLocalGroup(user.id,threadId);}catch{/* Root observer retries cleanup; access stays closed. */}
   if(active){if(claimGroupAccessNotice(user.id,threadId))Alert.alert(chatT("groupAccessLost"),chatT("groupDraftDiscarded"));navigation.popTo("DirectMessages");}
  }else if(active)setValue(previous=>previous.scope===scope?{...previous,error:true}:{scope,error:true});}
  finally{busy=false;if(again&&active){again=false;void load();}}
 };
 refreshRef.current=()=>{void load();};void load();
 const foreground=AppState.addEventListener("change",state=>{if(state==="active")void load();});const interval=setInterval(()=>{if(AppState.currentState==="active")void load();},30000);
 const channel=supabase?.channel(`group-management:${user.id}:${threadId}:${++subscriptionInstance}`)
 .on("postgres_changes",{event:"*",schema:"public",table:"message_thread_members",filter:`thread_id=eq.${threadId}`},()=>void load())
 .on("postgres_changes",{event:"UPDATE",schema:"public",table:"message_threads",filter:`id=eq.${threadId}`},()=>void load())
 .on("postgres_changes",{event:"*",schema:"public",table:"group_access_events",filter:`user_id=eq.${user.id}`},payload=>{if(payload.new && (payload.new as Record<string,unknown>).thread_id===threadId)void load();}).subscribe(status=>{if(!active)return;if(status==="SUBSCRIBED")void load();else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT")setValue(previous=>previous.scope===scope?{...previous,error:true}:{scope,error:true});});
 return()=>{active=false;refreshRef.current=()=>undefined;foreground.remove();clearInterval(interval);if(channel)void supabase?.removeChannel(channel);};
 },[scope,threadId,user?.id,enabled,navigation]);
 useFocusEffect(useCallback(()=>{refreshRef.current();},[scope]));
 return{...(value.scope===scope?value:{data:undefined,error:false}),refresh:()=>refreshRef.current()};
}
