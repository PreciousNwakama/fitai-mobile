import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { ReliableConversation, type ConversationSnapshot } from "./chatReliability";
import { loadDirectMessagePage, locateDirectMessage, loadThreadUserState, markDirectMessagesRead, subscribeToConversation } from "../services/MessagingService";
import { deliverChatMessage, releaseChatMedia, stageChatMedia } from "../services/ChatMediaService";

const empty: ConversationSnapshot = { messages: [], pending: [], loading: false, loadingOlder: false, hasMore: false, offline: false, revision: 0 };

export function useReliableConversation(threadId: string | null, userId?: string) {
  const key = JSON.stringify([threadId,userId]);
  const [result,setResult] = useState<{key?:string;controller?:ReliableConversation;snapshot:ConversationSnapshot}>({snapshot:empty});
  useEffect(() => {
    if(!threadId||!userId){setResult({key,snapshot:empty});return;}
    const controller = new ReliableConversation(threadId,userId,{
      storage:AsyncStorage,page:loadDirectMessagePage,state:loadThreadUserState,read:markDirectMessagesRead,subscribe:subscribeToConversation,
      locate:locateDirectMessage,send:deliverChatMessage,stage:stageChatMedia,release:releaseChatMedia
    });
    const update = () => setResult({ key,controller,snapshot:controller.getSnapshot() });
    const unlisten = controller.listen(update);
    update();
    void controller.start();
    const foreground = AppState.addEventListener("change", state => { if (state === "active") void controller.sync(); });
    // Reconcile missed recall/delete/state events even if a channel temporarily
    // loses its subscription without a reliable network-reachability callback.
    const interval = setInterval(() => { if (AppState.currentState === "active") void controller.sync(); }, 30000);
    return () => { clearInterval(interval); foreground.remove(); unlisten(); controller.stop(); };
  }, [key,threadId,userId]);
  return {controller:result.key===key?result.controller:undefined,snapshot:result.key===key?result.snapshot:empty};
}
