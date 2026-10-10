import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "./auth";
import { loadGroupBackground, loadGroupPersonalSettings, subscribeGroupBackground, type GroupBackground, type GroupPersonalSettings } from "../services/GroupPersonalService";
export function useGroupPersonalSettings(threadId:string,enabled=true){
  const {user}=useAuth();const scope=JSON.stringify([user?.id,threadId,enabled]);
  const [result,setResult]=useState<{scope:string;settings?:GroupPersonalSettings;background:GroupBackground;error:boolean}>({scope:"",background:{theme:"default"},error:false});
  const generation=useRef(0),refresh=useRef<()=>void>(()=>undefined);
  useEffect(()=>{
    if(!enabled||!user?.id)return;
    let active=true;
    const load=async()=>{const request=++generation.current;const background=await loadGroupBackground(user.id,threadId);
      try{const settings=await loadGroupPersonalSettings(threadId);if(active&&request===generation.current)setResult({scope,settings,background,error:false});}
      catch{if(active&&request===generation.current)setResult(previous=>({scope,settings:previous.scope===scope?previous.settings:undefined,background,error:true}));}
    };
    refresh.current=()=>{void load();};void load();
    const unsubscribe=subscribeGroupBackground(user.id,threadId,()=>{void load();});
    return()=>{active=false;++generation.current;unsubscribe();refresh.current=()=>undefined;};
  },[scope,enabled,threadId,user?.id]);
  useFocusEffect(useCallback(()=>{refresh.current();},[scope]));
  return{...(result.scope===scope?result:{settings:undefined,background:{theme:"default"} as GroupBackground,error:false}),refresh:()=>refresh.current()};
}
