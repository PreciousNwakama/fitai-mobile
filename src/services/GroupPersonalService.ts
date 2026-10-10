import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import { supabase } from "../lib/supabase";
import { isUuid } from "./MessagingService";
import { resolveChatAttachment } from "./ChatAttachmentSource";

export type GroupPersonalSettings={alias:string|null;muted:boolean;pinned:boolean;showNicknames:boolean};
export type GroupBackground={theme:"default"|"lavender"|"mint";uri?:string};
export const groupBackgroundColors={default:"#F5F0EB",lavender:"#F0E9FA",mint:"#E8F3ED"};
export async function loadGroupPersonalSettings(threadId:string):Promise<GroupPersonalSettings>{
  if(!supabase)throw new Error("Messaging unavailable");
  const {data,error}=await supabase.rpc("get_group_personal_settings",{target:threadId});
  if(error)throw error;
  if(!data)throw new Error("Conversation unavailable");
  return data as GroupPersonalSettings;
}
export async function saveGroupPersonalSettings(threadId:string,userId:string,patch:Partial<GroupPersonalSettings>):Promise<GroupPersonalSettings>{
  if(!supabase)throw new Error("Messaging unavailable");
  const {data:auth,error:authError}=await supabase.auth.getUser();
  if(authError||auth.user?.id!==userId)throw new Error("Session changed");
  const {data,error}=await supabase.rpc("update_group_personal_settings",{target:threadId,new_alias:patch.alias??null,muted:patch.muted??null,pinned:patch.pinned??null,show_nicknames:patch.showNicknames??null});
  if(error)throw error;
  return data as GroupPersonalSettings;
}
const backgroundListeners=new Map<string,Set<()=>void>>();
function backgroundKey(user:string,thread:string){if(!isUuid(user)||!isUuid(thread))throw new Error("Invalid background scope");return `peefit:group-background:v1:${user}:${thread}`;}
function backgroundDirectory(user:string,thread:string){backgroundKey(user,thread);if(!FileSystem.documentDirectory)throw new Error("Local storage unavailable");return `${FileSystem.documentDirectory}group-backgrounds/${user}/${thread}/`;}
export function subscribeGroupBackground(user:string,thread:string,listener:()=>void){const key=backgroundKey(user,thread);const listeners=backgroundListeners.get(key)??new Set();listeners.add(listener);backgroundListeners.set(key,listeners);return()=>{listeners.delete(listener);if(!listeners.size)backgroundListeners.delete(key);};}
export async function loadGroupBackground(user:string,thread:string):Promise<GroupBackground>{
  const key=backgroundKey(user,thread);
  try{const value=JSON.parse(await AsyncStorage.getItem(key)??"null");if(!value||!["default","lavender","mint"].includes(value.theme))return{theme:"default"};
    const uri=typeof value.uri==="string"&&value.uri.startsWith(backgroundDirectory(user,thread))&&(await FileSystem.getInfoAsync(value.uri)).exists?value.uri:undefined;
    return{theme:value.theme,uri};
  }catch{return{theme:"default"};}
}
export async function saveGroupBackground(user:string,thread:string,theme:GroupBackground["theme"],source?:string){
  if(!["default","lavender","mint"].includes(theme))throw new Error("Invalid theme");
  const key=backgroundKey(user,thread),previous=await loadGroupBackground(user,thread),directory=backgroundDirectory(user,thread);
  let uri:string|undefined;
  if(source){await FileSystem.makeDirectoryAsync(directory,{intermediates:true});uri=`${directory}${Date.now()}-${Math.random().toString(16).slice(2)}.jpg`;await FileSystem.copyAsync({from:source,to:uri});}
  try{await AsyncStorage.setItem(key,JSON.stringify({theme,uri}));}
  catch(error){if(uri)await FileSystem.deleteAsync(uri,{idempotent:true}).catch(()=>undefined);throw error;}
  if(previous.uri&&previous.uri!==uri&&previous.uri.startsWith(directory))await FileSystem.deleteAsync(previous.uri,{idempotent:true}).catch(()=>undefined);
  backgroundListeners.get(key)?.forEach(listener=>listener());
  return{theme,uri};
}
export type GroupHistoryMessage={id:string;senderId:string;content:string;createdAt:string;kind:string;mediaUrl?:string;mediaType?:string;attachments?:{type:string;uri:string}[]};
export type GroupHistoryFilter={term?:string;senderId?:string;from?:string;until?:string;mediaOnly?:boolean};
export async function searchGroupHistory(threadId:string,filter:GroupHistoryFilter,cursor?:{id:string;createdAt:string},limit=40){
  if(!supabase)throw new Error("Messaging unavailable");
  const {data,error}=await supabase.rpc("search_group_chat_history",{target:threadId,search_term:filter.term??"",sender:filter.senderId??null,from_time:filter.from??null,until_time:filter.until??null,media_only:filter.mediaOnly??false,before_time:cursor?.createdAt??null,before_id:cursor?.id??null,page_size:limit});
  if(error)throw error;
  const messages=await Promise.all((data.messages as GroupHistoryMessage[]).slice(0,limit).map(async row=>({...row,mediaUrl:row.mediaUrl?await resolveChatAttachment(row.mediaUrl).catch(()=>undefined):undefined,attachments:row.attachments?await Promise.all(row.attachments.map(async attachment=>({...attachment,uri:await resolveChatAttachment(attachment.uri).catch(()=>"")}))):undefined})));
  return{messages,hasMore:Boolean(data.hasMore)};
}
