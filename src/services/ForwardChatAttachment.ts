import * as FileSystem from "expo-file-system/legacy";
import { createMessageId, type DirectMessageInput } from "./MessagingService";
import { resolveChatAttachment } from "./ChatAttachmentSource";
import { stageChatMedia, deliverChatMessage, releaseChatMedia } from "./ChatMediaService";
export async function forwardChatAttachment(input: DirectMessageInput) {
  if (!input.mediaUrl || !input.mediaType || !FileSystem.cacheDirectory) throw new Error("Attachment unavailable");
  const id=input.clientMessageId??createMessageId();
  const temporary=`${FileSystem.cacheDirectory}forward-attachment-${id}.${input.mediaType === "video" ? "mp4" : "jpg"}`;
  let staged;
  try {
    const source=await resolveChatAttachment(input.mediaUrl);
    const downloaded=await FileSystem.downloadAsync(source,temporary);
    if(downloaded.status !== 200) throw new Error("Attachment download failed");
    staged=await stageChatMedia({...input,mediaUrl:undefined,mediaLocalUri:temporary,clientMessageId:id,createdAt:new Date().toISOString(),status:"pending"});
    return await deliverChatMessage(staged);
  } finally {
    await FileSystem.deleteAsync(temporary,{idempotent:true}).catch(()=>undefined);
    if(staged)await releaseChatMedia(staged).catch(()=>undefined);
  }
}
