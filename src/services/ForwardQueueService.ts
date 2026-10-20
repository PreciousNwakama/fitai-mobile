import AsyncStorage from "@react-native-async-storage/async-storage";
import { createMessageId, getOrCreateDirectThread, isUuid } from "./MessagingService";
import { getChatQueue } from "./ChatQueueService";
import type { ForwardRecipient } from "../data/chatForwarding";
import { chatT } from "../utils/chatLocalization";

export type ForwardQueueJob = { recipient:ForwardRecipient; threadId?:string; ids:string[]; accepted:number; confirmed:string[]; failed?:boolean; cancelled?:boolean };
export type ForwardQueueBatch = { id:string; owner:string; sourceThread:string; sourceIds:string[]; jobs:ForwardQueueJob[] };
const prefix=(owner:string)=>`peefit:forward-queue:v2:${owner}:`;
const listeners=new Set<()=>void>(),running=new Map<string,Promise<void>>(),writing=new Map<string,Promise<void>>();
const watches=new Map<string,()=>void>();
const batches=new Map<string,ForwardQueueBatch>();
export function subscribeForwardQueues(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}
function save(batch:ForwardQueueBatch){
  const key=prefix(batch.owner)+batch.id,record=JSON.stringify(batch);
  const write=(writing.get(key)??Promise.resolve()).catch(()=>undefined).then(()=>AsyncStorage.setItem(key,record));writing.set(key,write);
  return write.then(()=>{listeners.forEach(listener=>listener());});
}
export function createForwardQueue(owner:string,sourceThread:string,sourceIds:string[],recipients:ForwardRecipient[]):ForwardQueueBatch {
  const batch={id:createMessageId(),owner,sourceThread,sourceIds:[...sourceIds],jobs:recipients.map(recipient=>({recipient,ids:sourceIds.map(()=>createMessageId()),accepted:0,confirmed:[]}))};
  batches.set(prefix(owner)+batch.id,batch);return batch;
}
export async function loadForwardQueues(owner:string){
  const result:ForwardQueueBatch[]=[];
  for(const key of await AsyncStorage.getAllKeys())if(key.startsWith(prefix(owner))){
    const batch=JSON.parse(await AsyncStorage.getItem(key)??"null") as ForwardQueueBatch;
    if(!batch||batch.owner!==owner||!isUuid(batch.id)||!isUuid(batch.sourceThread)||!Array.isArray(batch.sourceIds)||!batch.sourceIds.every(isUuid)||!Array.isArray(batch.jobs)||batch.jobs.some(job=>!job.recipient||typeof job.recipient.key!=="string"||typeof job.recipient.name!=="string"||job.threadId!==undefined&&!isUuid(job.threadId)||!Array.isArray(job.confirmed)||!Array.isArray(job.ids)||job.ids.length!==batch.sourceIds.length||!job.ids.every(isUuid)||!job.confirmed.every(id=>job.ids.includes(id))||!Number.isInteger(job.accepted)||job.accepted<0||job.accepted>job.ids.length))throw Error("Invalid forwarding queue");
    const existing=batches.get(key);if(!existing)batches.set(key,batch);result.push(existing??batch);
  }
  return result;
}
function watch(batch:ForwardQueueBatch,job:ForwardQueueJob){
  if(!job.threadId)return;
  const key=`${batch.owner}:${batch.id}:${job.threadId}`;if(watches.has(key))return;
  const entry=getChatQueue(job.threadId,batch.owner);
  const update=()=>{
    const snapshot=entry.controller.getSnapshot();let changed=false;
    for(const id of job.ids)if(!job.confirmed.includes(id)&&snapshot.messages.some(message=>message.id===id)){job.confirmed.push(id);changed=true;}
    const failed=snapshot.pending.some(message=>job.ids.includes(message.clientMessageId)&&message.status==="failed");
    if(job.failed!==failed){job.failed=failed;changed=true;}
    if(changed)void save(batch).catch(()=>undefined);
  };
  watches.set(key,entry.controller.listen(update));update();
}
async function process(batch:ForwardQueueBatch){
  for(const job of batch.jobs){
    if(job.cancelled||job.confirmed.length===job.ids.length)continue;
    try{
      job.threadId??=job.recipient.threadId??(job.recipient.userId?await getOrCreateDirectThread(batch.owner,job.recipient.userId)??undefined:undefined);
      if(!job.threadId)throw Error("Destination unavailable");
      await save(batch);
      const entry=getChatQueue(job.threadId,batch.owner,{title:job.recipient.name,otherUserId:job.recipient.userId??"",threadType:job.recipient.userId?"private":"group"});
      await entry.ready;watch(batch,job);
      for(let index=job.accepted;index<batch.sourceIds.length;index++){
        if(job.cancelled)break;
        await entry.controller.enqueue({clientMessageId:job.ids[index],threadId:job.threadId,senderId:batch.owner,receiverId:job.recipient.userId,content:chatT("forwardPreparing"),forwardSource:{threadId:batch.sourceThread,messageId:batch.sourceIds[index]}});
        job.accepted=index+1;await save(batch);
      }
    }catch{job.failed=true;await save(batch);}
  }
}
export function runForwardQueue(batch:ForwardQueueBatch){
  const key=prefix(batch.owner)+batch.id;const previous=running.get(key);if(previous)return previous;
  const run=process(batch).finally(()=>running.delete(key));running.set(key,run);return run;
}
export async function submitForwardQueue(batch:ForwardQueueBatch){await save(batch);await runForwardQueue(batch);return batch;}
export async function retryForwardQueue(batch:ForwardQueueBatch){
  await runForwardQueue(batch);
  for(const job of batch.jobs)if(job.threadId&&!job.cancelled)void getChatQueue(job.threadId,batch.owner).controller.retryPending();
}
export async function cancelForwardQueue(batch:ForwardQueueBatch){
  // Durable cancellation is recorded before stopping unfinished destination work.
  for(const job of batch.jobs)job.cancelled=true;
  await save(batch);
  for(const job of batch.jobs)if(job.threadId){const entry=getChatQueue(job.threadId,batch.owner);await entry.ready;for(const id of job.ids)await entry.controller.discard(id);}
}
export async function resumeForwardQueues(owner:string){
  const legacyKey=`peefit:chat-forward:v1:${owner}`,raw=await AsyncStorage.getItem(legacyKey);
  if(raw){
    const old=JSON.parse(raw);
    if(old.userId!==owner||!isUuid(old.sourceThreadId)||!Array.isArray(old.sourceIds)||!old.sourceIds.every(isUuid)||!Array.isArray(old.jobs)||old.jobs.some((job:any)=>!job.recipient||typeof job.recipient.key!=="string"||!Array.isArray(job.messageIds)||job.messageIds.length!==old.sourceIds.length||!job.messageIds.every(isUuid)||!Number.isInteger(job.completed)||job.completed<0||job.completed>old.sourceIds.length))throw Error("Invalid legacy forwarding queue");
    if(old.jobs.length){
      const id=old.jobs[0].messageIds[0];
      if(!await AsyncStorage.getItem(prefix(owner)+id))await save({id,owner,sourceThread:old.sourceThreadId,sourceIds:old.sourceIds,jobs:old.jobs.map((job:any)=>({recipient:job.recipient,threadId:job.threadId,ids:job.messageIds,accepted:job.completed,confirmed:job.messageIds.slice(0,job.completed)}))});
    }
    await AsyncStorage.removeItem(legacyKey);
  }
  for(const batch of await loadForwardQueues(owner))void runForwardQueue(batch).catch(()=>undefined);
}
export function stopForwardObservers(){watches.forEach(off=>off());watches.clear();batches.clear();}
