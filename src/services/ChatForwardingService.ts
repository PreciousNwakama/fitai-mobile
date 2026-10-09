import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import {ForwardRunner,type ForwardBatch,type ForwardRecipient} from "../data/chatForwarding";
import {createMessageId,findSentMessage,getOrCreateDirectThread,loadChatThread,locateDirectMessage,isUuid} from "./MessagingService";
import {resolveChatAttachment} from "./ChatAttachmentSource";
import {resolveVoiceMediaSource} from "./VoiceMediaSource";
import {deliverChatMessage,releaseChatMedia,stageChatMedia} from "./ChatMediaService";
import type {PendingMessage} from "../data/chatReliability";

const key=(user:string)=>`peefit:chat-forward:v1:${user}`;
export const discardForwardBatch=(userId:string)=>AsyncStorage.removeItem(key(userId));
export function createForwardBatch(userId:string,sourceThreadId:string,sourceIds:string[],recipients:ForwardRecipient[]):ForwardBatch{
  return {userId,sourceThreadId,sourceIds:[...sourceIds],jobs:recipients.map(recipient=>({recipient,messageIds:sourceIds.map(()=>createMessageId()),completed:0,status:"pending"}))};
}
export async function loadForwardBatch(userId:string):Promise<ForwardBatch|undefined>{
  const raw=await AsyncStorage.getItem(key(userId));if(!raw)return;
  const batch=JSON.parse(raw) as ForwardBatch;
  if(batch.userId!==userId||!isUuid(batch.sourceThreadId)||!Array.isArray(batch.sourceIds)||!batch.sourceIds.every(isUuid)||!Array.isArray(batch.jobs))throw Error("Invalid forwarding batch");
  if(batch.jobs.some(job=>!Array.isArray(job.messageIds)||job.messageIds.length!==batch.sourceIds.length||!job.messageIds.every(isUuid)||!Number.isInteger(job.completed)||job.completed<0||job.completed>batch.sourceIds.length))throw Error("Invalid forwarding jobs");
  return batch.jobs.every(job=>job.status==="done")?undefined:batch;
}
export function createForwardRunner(userId:string){
  return new ForwardRunner({save:batch=>AsyncStorage.setItem(key(userId),JSON.stringify(batch)),resolve:async recipient=>{
    const threadId=recipient.threadId??(recipient.userId?await getOrCreateDirectThread(userId,recipient.userId):undefined);
    if(!threadId)throw Error("Destination unavailable");await loadChatThread(threadId,userId);return threadId;
  },send:async(batch,job,index)=>{
    if(batch.userId!==userId||!job.threadId)throw Error("Invalid forwarding account");
    const id=job.messageIds[index],threadId=job.threadId;
    if(await findSentMessage(id,threadId,userId))return;
    const source=await locateDirectMessage(batch.sourceThreadId,userId,batch.sourceIds[index]);
    if(!source||source.recalledAt)throw Error("Source unavailable");
    const destination=await loadChatThread(threadId,userId);
    let pending:PendingMessage={threadId,senderId:userId,receiverId:destination.recipientId,clientMessageId:id,content:source.content,location:source.location,sharedPostId:source.sharedPostId,createdAt:new Date().toISOString(),status:"pending"};
    const temporary:string[]=[];let staged:PendingMessage|undefined;
    try{
      const download=async(uri:string,type:"image"|"video"|"file"|"voice",offset:number)=>{
        if(!FileSystem.cacheDirectory)throw Error("Storage unavailable");
        const path=`${FileSystem.cacheDirectory}forward-${id}-${offset}.${type==="voice"?"m4a":type==="video"?"mp4":"jpg"}`;temporary.push(path);
        const url=await(type==="voice"?resolveVoiceMediaSource(uri):resolveChatAttachment(uri));
        const result=await FileSystem.downloadAsync(url,path);if(result.status!==200)throw Error("Download failed");return path;
      };
      if(source.attachments?.length){
        pending.localAttachments=[];
        for(const [offset,item] of source.attachments.entries())pending.localAttachments.push({type:item.type,uri:await download(item.uri,item.type,offset)});
      }else if(source.mediaUrl&&source.mediaType){pending.mediaType=source.mediaType;pending.mediaLocalUri=await download(source.mediaUrl,source.mediaType,0);}
      staged=await stageChatMedia(pending);await deliverChatMessage(staged);
    }finally{
      await Promise.all(temporary.map(path=>FileSystem.deleteAsync(path,{idempotent:true}).catch(()=>undefined)));
      if(staged)await releaseChatMedia(staged).catch(()=>undefined);
    }
  }});
}
