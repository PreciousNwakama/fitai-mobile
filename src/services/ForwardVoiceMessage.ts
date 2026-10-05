import * as FileSystem from "expo-file-system/legacy";
import { deliverChatMessage, releaseChatMedia, stageChatMedia } from "./ChatMediaService";
import { createMessageId, type DirectMessageInput } from "./MessagingService";
import { resolveVoiceMediaSource } from "./VoiceMediaSource";

// Give the destination thread its own object. Reusing another thread's object
// would prevent recipients from renewing its private signed URL later.
export async function forwardVoiceMessage(input: DirectMessageInput & {mediaUrl: string}) {
  const id=input.clientMessageId??createMessageId();
  if(!FileSystem.cacheDirectory)throw new Error("Local media storage unavailable");
  const temporary=`${FileSystem.cacheDirectory}forward-voice-${id}.m4a`;
  let staged;
  try{
    const source=await resolveVoiceMediaSource(input.mediaUrl);
    const download=await FileSystem.downloadAsync(source,temporary);
    if(download.status!==200)throw new Error("Voice download failed");
    staged=await stageChatMedia({...input,clientMessageId:id,createdAt:new Date().toISOString(),mediaType:"voice",mediaUrl:undefined,mediaLocalUri:temporary,status:"pending"});
    return await deliverChatMessage(staged);
  }finally{
    await FileSystem.deleteAsync(temporary,{idempotent:true}).catch(()=>undefined);
    if(staged)await releaseChatMedia(staged).catch(()=>undefined);
  }
}
