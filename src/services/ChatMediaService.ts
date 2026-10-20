import * as FileSystem from "expo-file-system/legacy";
import { preparePostVideo } from "./VideoPreparationService";
import { uploadCommunityFile } from "./CommunityUploadService";

const MAX_CHAT_BYTES=16*1024*1024;
async function uploadChatFile(uri:string,path:string,type:string,onProgress?: (value: SendProgress) => void, signal?: AbortSignal){
  try { await prepareAndUploadChatFile(uri,path,type,onProgress,signal); }
  catch(error) { throw Object.assign(error instanceof Error ? error : new Error("Media failed"),error,{stage:(error as {stage?:string})?.stage ?? "preparation"}); }
}
async function prepareAndUploadChatFile(uri:string,path:string,type:string,onProgress?: (value: SendProgress) => void, signal?: AbortSignal){
  onProgress?.({stage:"preparation",progress:0});
  let source=uri;
  const preparedUri=`${uri}.prepared.mp4`;
  if(type==="video/mp4"){
    const cached=await FileSystem.getInfoAsync(preparedUri);
    if(cached.exists&&cached.size>0&&cached.size<=MAX_CHAT_BYTES)source=preparedUri;
    else {
      const prepared=await preparePostVideo(uri,{force:true,maxBytes:MAX_CHAT_BYTES,signal,onProgress:progress=>onProgress?.({stage:"preparation",progress})}).catch(error=>{throw Object.assign(error,{stage:"preparation"});});
      try{
        await FileSystem.copyAsync({from:prepared.uri,to:`${preparedUri}.copying`});
        await FileSystem.deleteAsync(preparedUri,{idempotent:true});
        await FileSystem.moveAsync({from:`${preparedUri}.copying`,to:preparedUri});source=preparedUri;
      } finally{
        await FileSystem.deleteAsync(`${preparedUri}.copying`,{idempotent:true}).catch(()=>undefined);
        if(prepared.temporary)await FileSystem.deleteAsync(prepared.uri,{idempotent:true}).catch(()=>undefined);
      }
    }
  }
  const info=await FileSystem.getInfoAsync(source);
  if(!info.exists||info.size<=0)throw Object.assign(new Error("Media unavailable"),{code:"MEDIA_PREPARATION_FAILED"});
  if(info.size>MAX_CHAT_BYTES)throw Object.assign(new Error("Media too large"),{code:"MEDIA_TOO_LARGE"});
  onProgress?.({stage:"upload",progress:0});
  try{await uploadCommunityFile(source,path,type,progress=>onProgress?.({stage:"upload",progress}),"message_media",signal);}
  catch(error){if(String((error as {status?:number;statusCode?:string}).status??(error as {statusCode?:string}).statusCode)!=="409")throw Object.assign(error instanceof Error?error:new Error("Upload failed"),error,{stage:"upload"});}
}

import type { PendingMessage, SendProgress } from "../data/chatReliability";
import { supabase } from "../lib/supabase";
import { findSentMessage, isUuid, sendDirectMessage } from "./MessagingService";

function mediaDirectory(user: string) {
  if (!FileSystem.documentDirectory || !isUuid(user)) throw new Error("Local media storage unavailable");
  return `${FileSystem.documentDirectory}chat-outbox/${user}/`;
}

export async function stageChatMedia(message: PendingMessage): Promise<PendingMessage> {
  try { return await stageMedia(message); }
  catch (error) { throw Object.assign(new Error("Media staging failed"),{code:"CHAT_STAGING_FAILED",stage:"staging"}); }
}
async function stageMedia(message: PendingMessage): Promise<PendingMessage> {
  if (message.localAttachments?.length) {
    if (!isUuid(message.clientMessageId) || message.localAttachments.length > 10) throw new Error("Invalid album");
    const directory = mediaDirectory(message.senderId);
    await FileSystem.makeDirectoryAsync(directory, {intermediates:true});
    const staged: NonNullable<PendingMessage["localAttachments"]> = [];
    try {
      for (const [index, attachment] of message.localAttachments.entries()) {
        const destination = `${directory}${message.clientMessageId}_${index}.${attachment.type === "video" ? "mp4" : "jpg"}`;
        if (attachment.uri !== destination) await FileSystem.copyAsync({from:attachment.uri,to:destination});
        staged.push({...attachment,uri:destination});
      }
      return {...message,localAttachments:staged};
    } catch (error) { await Promise.all(staged.map(item=>FileSystem.deleteAsync(item.uri,{idempotent:true}).catch(()=>undefined))); throw error; }
  }
  if (!message.mediaLocalUri) return message;
  if (!isUuid(message.clientMessageId)) throw new Error("Invalid message identifier");
  const directory = mediaDirectory(message.senderId);
  const destination = `${directory}${message.clientMessageId}.${message.mediaType === "voice" ? "m4a" : message.mediaType === "video" ? "mp4" : "jpg"}`;
  await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
  if (message.mediaLocalUri !== destination) await FileSystem.copyAsync({ from: message.mediaLocalUri, to: destination });
  return { ...message, mediaLocalUri: destination };
}

export async function releaseChatMedia(message: PendingMessage) {
  for (const attachment of message.localAttachments ?? []) {
    if (attachment.uri.startsWith(mediaDirectory(message.senderId))) await Promise.all([attachment.uri,`${attachment.uri}.prepared.mp4`,`${attachment.uri}.prepared.mp4.copying`].map(uri=>FileSystem.deleteAsync(uri,{idempotent:true})));
  }
  if (message.mediaLocalUri?.startsWith(mediaDirectory(message.senderId))) {
    await Promise.all([message.mediaLocalUri,`${message.mediaLocalUri}.prepared.mp4`,`${message.mediaLocalUri}.prepared.mp4.copying`].map(uri=>FileSystem.deleteAsync(uri,{idempotent:true})));
  }
}

export async function deliverChatMessage(message: PendingMessage, onProgress?: (value: SendProgress) => void, signal?: AbortSignal) {
  // Check for a committed send before touching a possibly evicted local file.
  const existing = await findSentMessage(message.clientMessageId, message.threadId, message.senderId);
  if (existing) return existing;
  if (message.localAttachments?.length) {
    if (!supabase) throw new Error("Messaging unavailable");
    const attachments: NonNullable<PendingMessage["attachments"]> = [];
    for (const [index, item] of message.localAttachments.entries()) {
      const path = `${message.senderId}/${message.threadId}/${message.clientMessageId}_${index}.${item.type === "video" ? "mp4" : "jpg"}`;
      await uploadChatFile(item.uri,path,item.type === "video" ? "video/mp4" : "image/jpeg",value=>onProgress?.({...value,item:index+1,total:message.localAttachments!.length}),signal);
      const signed = await supabase.storage.from("message_media").createSignedUrl(path,60*60*24*7);
      if (signed.error || !signed.data?.signedUrl) throw Object.assign(new Error("Media authorization failed"),signed.error,{stage:"upload"});
      attachments.push({type:item.type,uri:signed.data.signedUrl,storagePath:path});
    }
    if(signal?.aborted)throw Object.assign(new Error("Cancelled"),{code:"MEDIA_CANCELLED"});
    onProgress?.({stage:"insertion"});
    return sendDirectMessage({...message,attachments}).catch(error=>{throw Object.assign(error,{stage:"insertion"});});
  }
  let mediaUrl = message.mediaUrl;
  if (message.mediaLocalUri && !mediaUrl) {
    if (!supabase) throw new Error("Messaging unavailable");
    const path = `${message.senderId}/${message.threadId}/${message.clientMessageId}.${message.mediaType === "voice" ? "m4a" : message.mediaType === "video" ? "mp4" : "jpg"}`;
    await uploadChatFile(message.mediaLocalUri,path,message.mediaType === "voice" ? "audio/mp4" : message.mediaType === "video" ? "video/mp4" : "image/jpeg",onProgress,signal);
    const signed = await supabase.storage.from("message_media").createSignedUrl(path, 60 * 60 * 24 * 7);
    if (signed.error || !signed.data?.signedUrl) throw Object.assign(new Error("Media authorization failed"),signed.error,{stage:"upload"});
    mediaUrl = signed.data.signedUrl;
  }
  if(signal?.aborted)throw Object.assign(new Error("Cancelled"),{code:"MEDIA_CANCELLED"});
  onProgress?.({stage:"insertion"});
  return sendDirectMessage({ ...message, mediaUrl }).catch(error=>{throw Object.assign(error,{stage:"insertion"});});
}
