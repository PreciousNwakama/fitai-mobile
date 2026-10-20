import * as FileSystem from "expo-file-system/legacy";
import type { PendingMessage, SendProgress } from "../data/chatReliability";
import { findSentMessage, locateDirectMessage } from "./MessagingService";
import { resolveChatAttachment } from "./ChatAttachmentSource";
import { resolveVoiceMediaSource } from "./VoiceMediaSource";
import { stageChatMedia } from "./ChatMediaService";

export async function prepareForwardMessage(message: PendingMessage, progress: (value: SendProgress) => void, signal: AbortSignal) {
  if (!message.forwardSource || await findSentMessage(message.clientMessageId,message.threadId,message.senderId)) return message;
  const cancelled = () => { if(signal.aborted)throw Object.assign(new Error("Cancelled"),{code:"MEDIA_CANCELLED"}); };
  cancelled(); progress({stage:"preparation"});
  const source = await locateDirectMessage(message.forwardSource.threadId,message.senderId,message.forwardSource.messageId);
  if (!source || source.recalledAt) throw Object.assign(new Error("Source unavailable"),{code:"42501",stage:"preparation"});
  // Revalidate source access on retry, but retain already staged destination files.
  if (message.localAttachments?.length || message.mediaLocalUri) return message;
  const next: PendingMessage = {...message,content:source.content,location:source.location,sharedPostId:source.sharedPostId};
  const temporary: string[] = [];
  try {
    const download = async (uri:string,type:string,index:number) => {
      cancelled();
      if(!FileSystem.cacheDirectory)throw Object.assign(new Error("Storage unavailable"),{code:"CHAT_STAGING_FAILED",stage:"staging"});
      const path = `${FileSystem.cacheDirectory}forward-${message.clientMessageId}-${index}.${type==="voice"?"m4a":type==="video"?"mp4":"jpg"}`;
      temporary.push(path);
      const url = await(type==="voice"?resolveVoiceMediaSource(uri):resolveChatAttachment(uri));
      const result = await FileSystem.downloadAsync(url,path);
      cancelled();
      if(result.status!==200)throw Object.assign(new Error("Download failed"),{status:result.status,stage:"preparation"});
      return path;
    };
    if(source.attachments?.length){
      next.localAttachments=[];
      for(const [index,item]of source.attachments.entries())next.localAttachments.push({type:item.type,uri:await download(item.uri,item.type,index)});
    }else if(source.mediaUrl&&source.mediaType){next.mediaType=source.mediaType;next.mediaLocalUri=await download(source.mediaUrl,source.mediaType,0);}
    const staged=await stageChatMedia(next);cancelled();return staged;
  }finally{await Promise.all(temporary.map(path=>FileSystem.deleteAsync(path,{idempotent:true}).catch(()=>undefined)));}
}
