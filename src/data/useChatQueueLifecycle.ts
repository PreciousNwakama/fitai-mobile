import { useLayoutEffect } from "react";
import { AppState } from "react-native";
import { resumeChatQueues, setChatQueueAccount, syncChatQueues } from "../services/ChatQueueService";
import { resumeForwardQueues, stopForwardObservers } from "../services/ForwardQueueService";

export function useChatQueueLifecycle(owner?: string){
  useLayoutEffect(()=>{
    setChatQueueAccount(owner);
    if(!owner)return;
    let active=true;
    const resume=()=>{if(!active)return;void resumeChatQueues(owner).then(()=>resumeForwardQueues(owner)).catch(()=>undefined);syncChatQueues(owner);};
    resume();
    const app=AppState.addEventListener("change",state=>{if(state==="active")resume();});
    const interval=setInterval(()=>{if(AppState.currentState==="active")syncChatQueues(owner);},30000);
    return()=>{active=false;stopForwardObservers();app.remove();clearInterval(interval);setChatQueueAccount(undefined);};
  },[owner]);
}
