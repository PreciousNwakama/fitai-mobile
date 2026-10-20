import AsyncStorage from "@react-native-async-storage/async-storage";
import { ReliableConversation } from "../data/chatReliability";
import { localChatInbox } from "../data/localChatInbox";
import { supabase } from "../lib/supabase";
import { deliverChatMessage, releaseChatMedia, stageChatMedia } from "./ChatMediaService";
import { prepareForwardMessage } from "./ForwardPreparationService";
import { listenGroupRevocation, loadGroupManagement, revokeLocalGroup } from "./GroupManagementService";
import { isUuid, loadChatThread, loadDirectMessagePage, loadThreadUserState, locateDirectMessage, markDirectMessagesRead, subscribeToConversation, type DirectThread } from "./MessagingService";

type Entry = { controller: ReliableConversation; ready: Promise<void>; views: number; used: number; info?: Partial<DirectThread>; cleanup: () => void };
const queues = new Map<string,Entry>();
let account: string | undefined;
export function setChatQueueAccount(owner?: string) {
  if(account===owner)return;
  queues.forEach(entry=>{entry.controller.stop();entry.cleanup();});queues.clear();account=owner;
}
async function verify(owner: string) {
  if(account!==owner||!supabase||(await supabase.auth.getUser()).data.user?.id!==owner)throw Object.assign(new Error("Account changed"),{status:401});
}
export function getChatQueue(thread: string, owner: string, info?: Partial<DirectThread>) {
  if(account!==owner)throw new Error("Account changed");
  const key=`${owner}:${thread}`;
  const existing=queues.get(key);if(existing){existing.used=Date.now();if(info)existing.info={...existing.info,...info};return existing;}
  const entry={} as Entry;entry.views=0;entry.used=Date.now();entry.info=info;entry.cleanup=()=>undefined;
  const controller=new ReliableConversation(thread,owner,{
    storage:AsyncStorage,page:loadDirectMessagePage,state:loadThreadUserState,locate:locateDirectMessage,
    authorize:async()=>{await verify(owner);const destination=await loadChatThread(thread,owner);entry.info={...entry.info,threadType:(destination.group?"group":"private"),otherUserId:destination.recipientId??""};return destination.group?{visibleFrom:(await loadGroupManagement(thread)).historyVisibleFrom}:{};},
    read:async()=>{if(entry.views>0)await markDirectMessagesRead(thread,owner);},subscribe:subscribeToConversation,
    stage:stageChatMedia,release:releaseChatMedia,
    prepare:async(message,progress,signal)=>{await verify(owner);return prepareForwardMessage(message,progress,signal);},
    send:async(message,progress,signal)=>{await verify(owner);return deliverChatMessage(message,progress,signal);},
    publish:async snapshot=>{if(account!==owner)return;const last=snapshot.messages.at(-1);await localChatInbox.update(owner,{id:thread,otherUserId:entry.info?.otherUserId??"",threadType:entry.info?.threadType??"private",title:entry.info?.title,avatarUrl:entry.info?.avatarUrl,lastMessage:last?.content||undefined,lastMessageAt:last?.createdAt??new Date().toISOString(),unread:0,archived:snapshot.state?.archived??false,muted:snapshot.state?.muted??false,pinned:snapshot.state?.pinned??false,markedUnread:snapshot.state?.markedUnread??false,clearedBefore:snapshot.state?.clearedBefore,deletedAt:snapshot.state?.deletedAt},{pending:snapshot.pending});}
  });
  entry.controller=controller;queues.set(key,entry);
  const off=listenGroupRevocation(owner,thread,()=>controller.revokeAccess());
  let revoked=false;
  const observe=controller.listen(()=>{if(controller.getSnapshot().accessRevoked&&!revoked){revoked=true;void revokeLocalGroup(owner,thread).catch(()=>undefined);}});
  entry.cleanup=()=>{off();observe();};entry.ready=controller.start();return entry;
}
export async function resumeChatQueues(owner: string) {
  if(account!==owner)return;
  for(const key of await AsyncStorage.getAllKeys()){
    if(account!==owner)return;
    const prefix=`peefit:chat-outbox:v2:${owner}:`;
    if(!key.startsWith(prefix))continue;
    const thread=key.slice(prefix.length);if(!isUuid(thread))continue;
    try{const record=JSON.parse(await AsyncStorage.getItem(key)??"{}");if(record.pending?.length){const entry=getChatQueue(thread,owner);await entry.ready;void entry.controller.sync();}}catch{/* A failed queue remains on disk for explicit recovery. */}
  }
}
export function syncChatQueues(owner: string){if(account===owner)queues.forEach((entry,key)=>{if(entry.views===0&&!entry.controller.getSnapshot().pending.length&&Date.now()-entry.used>60000){entry.controller.stop();entry.cleanup();queues.delete(key);}else void entry.controller.sync();});}
