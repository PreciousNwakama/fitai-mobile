import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "../lib/supabase";
import { localChatInbox } from "../data/localChatInbox";
import {releaseChatMedia} from "./ChatMediaService";
import type {PendingMessage} from "../data/chatReliability";
export type GroupManagement = {title:string;notice:string;approvalRequired:boolean;role:"owner"|"admin"|"member";total:number;historyVisibleFrom?:string|null};
export type GroupRequest = {id:string;userId:string;name:string;avatarUrl?:string;createdAt:string};
const accessNotices=new Set<string>();
const accessSessions=new Map<string,string>();
export function claimGroupAccessNotice(userId:string,threadId:string){const key=`${userId}:${threadId}`;if(accessNotices.has(key))return false;accessNotices.add(key);return true;}
export async function loadGroupManagement(threadId:string):Promise<GroupManagement>{
 if(!supabase)throw Error("Messaging unavailable");
 const {data,error}=await supabase.rpc("get_group_management",{target:threadId});if(error)throw error;if(!data)throw {code:"42501"};const key=`${(await supabase.auth.getSession()).data.session?.user.id}:${threadId}`,boundary=String(data.historyVisibleFrom);if(accessSessions.get(key)!==boundary){accessNotices.delete(key);accessSessions.set(key,boundary);}return data;
}
async function authenticated(userId:string){if(!supabase)throw Error("Messaging unavailable");const {data,error}=await supabase.auth.getUser();if(error||data.user?.id!==userId)throw {code:"PGRST301"};return supabase;}
export type GroupReportReason="spam"|"harassment"|"unsafe_content"|"other";
export async function reportGroup(threadId:string,userId:string,reason:GroupReportReason,notes:string){
 const client=await authenticated(userId);const {data,error}=await client.rpc("report_chat_group",{target:threadId,reason_code:reason,report_notes:notes.trim(),expected_user:userId});if(error)throw error;return data as string;
}
export async function updateGroupDetails(threadId:string,userId:string,patch:{title?:string;notice?:string}){
 const client=await authenticated(userId);const {data,error}=await client.rpc("update_group_details",{target:threadId,new_title:patch.title??null,new_notice:patch.notice??null});if(error)throw error;return data as GroupManagement;
}
export type GroupOperation="approval"|"reset_qr"|"remove"|"admin"|"transfer"|"leave"|"disband"|"approve"|"reject";
export async function manageGroup(threadId:string,userId:string,operation:GroupOperation,options:{memberId?:string;enabled?:boolean;requestId?:string}={}){
 const client=await authenticated(userId);const {data,error}=await client.rpc("manage_chat_group",{target:threadId,operation,member_id:options.memberId??null,enabled:options.enabled??null,request_id:options.requestId??null});if(error)throw error;
 if(operation==="leave"||operation==="disband")await revokeLocalGroup(userId,threadId);
 return data;
}
export async function loadGroupRequests(threadId:string):Promise<GroupRequest[]>{if(!supabase)throw Error("Messaging unavailable");const {data,error}=await supabase.rpc("get_group_pending_requests",{target:threadId});if(error)throw error;return data??[];}
const listeners=new Map<string,Set<()=>Promise<void>|void>>();
export function listenGroupRevocation(userId:string,threadId:string,listener:()=>Promise<void>|void){const key=`${userId}:${threadId}`,set=listeners.get(key)??new Set();set.add(listener);listeners.set(key,set);return()=>{set.delete(listener);};}
export async function revokeLocalGroup(userId:string,threadId:string){
 const cache=`peefit:chat:v1:${userId}:${threadId}`,outbox=`peefit:chat-outbox:v2:${userId}:${threadId}`;let pending:PendingMessage[]=[];
 const hadDraft=Boolean((await AsyncStorage.getItem(`peefit:chat-draft:${userId}:${threadId}`))?.trim());
 try{const saved=JSON.parse(await AsyncStorage.getItem(cache)??"{}");pending=(saved.pending??[]).filter((p:PendingMessage)=>p.senderId===userId&&p.threadId===threadId);}catch{/* No usable cache. */}
 try{const saved=JSON.parse(await AsyncStorage.getItem(outbox)??"{}");pending=[...pending,...(saved.pending??[]).filter((p:PendingMessage)=>p.senderId===userId&&p.threadId===threadId&&!pending.some(row=>row.clientMessageId===p.clientMessageId))];}catch{/* Legacy cleanup remains available. */}
 await Promise.all([...listeners.get(`${userId}:${threadId}`)??[]].map(fn=>Promise.resolve(fn())));
 await Promise.all(pending.map(p=>releaseChatMedia(p).catch(()=>undefined)));
 // Controllers finish queued persistence before these removals.
 await AsyncStorage.multiRemove([cache,outbox,`peefit:group-invite-batch:v1:${userId}:${threadId}`,`peefit:chat-destination:v1:${userId}:${threadId}`,`peefit:chat-draft:${userId}:${threadId}`,`peefit:chat-clear:v1:${userId}:${threadId}`,`peefit:group-identities:v1:${userId}:${threadId}`]);
 const inboxKey=`peefit:inbox:v1:${userId}`;try{const rows=JSON.parse(await AsyncStorage.getItem(inboxKey)??"[]");if(Array.isArray(rows))await AsyncStorage.setItem(inboxKey,JSON.stringify(rows.filter(row=>row.id!==threadId)));}catch{/* Optional inbox cache. */}
 await localChatInbox.forget(userId,threadId);
 return hadDraft||pending.length>0;
}
