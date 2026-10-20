import { useEffect, useState } from "react";
import type { DirectThread } from "../services/MessagingService";
import type { ReliableConversation, ConversationSnapshot } from "./chatReliability";
import { getChatQueue } from "../services/ChatQueueService";
const empty: ConversationSnapshot = { messages: [], pending: [], loading: false, loadingOlder: false, hasMore: false, offline: false, revision: 0 };
export function useReliableConversation(threadId: string | null, userId?: string, threadInfo?: Partial<DirectThread>) {
  const key=JSON.stringify([threadId,userId]);
  const [result,setResult]=useState<{key?:string;controller?:ReliableConversation;snapshot:ConversationSnapshot}>({snapshot:empty});
  useEffect(()=>{
    if(!threadId||!userId){setResult({key,snapshot:empty});return;}
    const entry=getChatQueue(threadId,userId,threadInfo);entry.views++;
    const update=()=>setResult({key,controller:entry.controller,snapshot:entry.controller.getSnapshot()});
    const off=entry.controller.listen(update);update();
    void entry.ready.then(()=>entry.controller.sync()).catch(()=>undefined);
    return()=>{off();entry.views=Math.max(0,entry.views-1);};
  },[key,threadId,userId]);
  return{controller:result.key===key?result.controller:undefined,snapshot:result.key===key?result.snapshot:empty};
}
