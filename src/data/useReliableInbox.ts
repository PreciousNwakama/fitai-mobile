import { localChatInbox } from "./localChatInbox";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { ReliableInbox, type InboxSnapshot } from "./chatReliability";
import { loadDirectThreads, subscribeToUserThreads } from "../services/MessagingService";

const empty: InboxSnapshot = { threads: null, loading: false, error: false };
export function useReliableInbox(userId?: string, language?: string) {
  const key=JSON.stringify([userId,language]);
  const [result,setResult] = useState<{key?:string;controller?:ReliableInbox;snapshot:InboxSnapshot}>({snapshot:empty});
  useEffect(()=>{
    if(!userId){setResult({key,snapshot:empty});return;}
    const controller=new ReliableInbox(userId,{
      storage:AsyncStorage,load:()=>loadDirectThreads(userId),local:threads=>localChatInbox.merge(userId,threads),subscribe:refresh=>{
        const remote=subscribeToUserThreads(userId,refresh,connected=>{if(connected)refresh();});
        const local=localChatInbox.listen(userId,()=>void controller.refreshLocal());
        return ()=>{remote();local();};
      }
    });
    const update = () => setResult({key,controller,snapshot:controller.getSnapshot()});
    const unlisten = controller.listen(update);
    update();
    void controller.start();
    const foreground = AppState.addEventListener("change", state => { if (state === "active") void controller.refresh(); });
    const interval = setInterval(() => { if (AppState.currentState === "active") void controller.refresh(); }, 30000);
    return () => { clearInterval(interval); foreground.remove(); unlisten(); controller.stop(); };
  },[key,userId,language]);
  return {controller:result.key===key?result.controller:undefined,snapshot:result.key===key?result.snapshot:empty};
}
