import {listenGroupRevocation,loadGroupManagement,revokeLocalGroup} from "../services/GroupManagementService";
import { localChatInbox } from "./localChatInbox";
import type { DirectThread } from "../services/MessagingService";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import { ReliableConversation, type ConversationSnapshot } from "./chatReliability";
import { loadDirectMessagePage, locateDirectMessage, loadThreadUserState, markDirectMessagesRead, subscribeToConversation } from "../services/MessagingService";
import { deliverChatMessage, releaseChatMedia, stageChatMedia } from "../services/ChatMediaService";

const empty: ConversationSnapshot = { messages: [], pending: [], loading: false, loadingOlder: false, hasMore: false, offline: false, revision: 0 };

export function useReliableConversation(threadId: string | null, userId?: string, threadInfo?: Partial<DirectThread>) {
  const infoRef=useRef({threadId,userId,info:threadInfo});infoRef.current={threadId,userId,info:threadInfo};
  const key = JSON.stringify([threadId,userId]);
  const [result,setResult] = useState<{key?:string;controller?:ReliableConversation;snapshot:ConversationSnapshot}>({snapshot:empty});
  useEffect(() => {
    if(!threadId||!userId){setResult({key,snapshot:empty});return;}
    const controller = new ReliableConversation(threadId,userId,{
      authorize:threadInfo?.threadType==="group"?async()=>({visibleFrom:(await loadGroupManagement(threadId)).historyVisibleFrom}):undefined,
      storage:AsyncStorage,page:loadDirectMessagePage,state:loadThreadUserState,read:markDirectMessagesRead,subscribe:subscribeToConversation,
      publish:async snapshot=>{const last=snapshot.messages.at(-1);const info=infoRef.current.threadId===threadId&&infoRef.current.userId===userId?infoRef.current.info:threadInfo;await localChatInbox.update(userId,{id:threadId,otherUserId:info?.otherUserId??"",threadType:info?.threadType??"private",title:info?.title,avatarUrl:info?.avatarUrl,lastMessage:last?.content||undefined,lastMessageAt:last?.createdAt??new Date().toISOString(),unread:0,archived:snapshot.state?.archived??false,muted:snapshot.state?.muted??false,pinned:snapshot.state?.pinned??false,markedUnread:snapshot.state?.markedUnread??false,clearedBefore:snapshot.state?.clearedBefore,deletedAt:snapshot.state?.deletedAt},{pending:snapshot.pending});},
      locate:locateDirectMessage,send:deliverChatMessage,stage:stageChatMedia,release:releaseChatMedia
    });
    let accessCleared=false;
    const update = () => {const snapshot=controller.getSnapshot();setResult({key,controller,snapshot});if(snapshot.accessRevoked&&!accessCleared){accessCleared=true;void Promise.resolve().then(()=>revokeLocalGroup(userId,threadId)).catch(()=>undefined);}};
    const unlisten = controller.listen(update);
    const unrevoked=listenGroupRevocation(userId,threadId,()=>controller.revokeAccess());
    update();
    void controller.start();
    const foreground = AppState.addEventListener("change", state => { if (state === "active") void controller.sync(); });
    // Reconcile missed recall/delete/state events even if a channel temporarily
    // loses its subscription without a reliable network-reachability callback.
    const interval = setInterval(() => { if (AppState.currentState === "active") void controller.sync(); }, 30000);
    return () => { clearInterval(interval); foreground.remove(); unlisten(); unrevoked(); controller.stop(); };
  }, [key,threadId,userId]);
  return {controller:result.key===key?result.controller:undefined,snapshot:result.key===key?result.snapshot:empty};
}
