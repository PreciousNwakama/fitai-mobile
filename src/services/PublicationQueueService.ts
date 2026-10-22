import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import {supabase} from '../lib/supabase';
import {createCommunityPost,loadCommunityStories} from '../data/community';
import {detachQueuedChannel,publishChannelDraft,type ChannelDraft} from './ChannelPublicationService';
import {loadStoryBatchDraft,releaseQueuedStory,detachQueuedStory,publishStoryBatch} from './StoryBatchService';
type HubInput=Pick<Parameters<typeof createCommunityPost>[0],'body'|'audience'|'isPremium'|'authorName'|'imageUris'|'mediaTypes'|'mediaType'|'category'>;
export type PublicationPayload={kind:'hub';input:HubInput}|{kind:'channel';channelId:string;draft:ChannelDraft;name:string}|{kind:'story';batchId:string;caption:string;uri?:string;mediaType?:'image'|'video'};
export type PublicationJob={version:1;id:string;owner:string;payload:PublicationPayload;stage:'queued'|'preparing'|'uploading'|'publishing'|'sent'|'failed'|'cancelled';progress:number;failure?:string;created:number};
const prefix=(owner:string)=>`peefit:publication:v1:${owner}:`;
const listeners=new Set<()=>void>(),results=new Set<(job:PublicationJob,result:unknown)=>void>();
let owner:string|undefined,epoch=0,running=false,items:PublicationJob[]=[],abort:AbortController|undefined,active:PublicationJob|undefined;
let writes=Promise.resolve(),restoring=Promise.resolve();
const emit=()=>listeners.forEach(fn=>fn());
export const publicationSnapshot=()=>items;
export function subscribePublications(fn:()=>void){listeners.add(fn);return()=>{listeners.delete(fn);};}
export function onPublicationResult(fn:(job:PublicationJob,result:unknown)=>void){results.add(fn);return()=>{results.delete(fn);};}
async function persist(job:PublicationJob){const copy=JSON.stringify(job);const next=writes.catch(()=>undefined).then(()=>AsyncStorage.setItem(prefix(job.owner)+job.id,copy));writes=next;await next;}
async function verify(account:string,ticket:number){if(owner!==account||epoch!==ticket||!supabase||(await supabase.auth.getUser()).data.user?.id!==account)throw Object.assign(new Error('Account changed'),{code:'ACCOUNT_CHANGED'});}
export function resumePublications(account?:string){restoring=restoring.catch(()=>undefined).then(()=>restore(account));return restoring;}
async function restore(account?:string){
 if(owner!==account){epoch++;if(active?.stage!=='publishing')abort?.abort();owner=account;items=[];emit();}
 if(!account||(running&&active?.owner===account))return;const ticket=epoch;await writes.catch(()=>undefined);
 const keys=(await AsyncStorage.getAllKeys()).filter(k=>k.startsWith(prefix(account)));
 const loaded:PublicationJob[]=[];
 for(const key of keys){const raw=await AsyncStorage.getItem(key);if(!raw)continue;const job=JSON.parse(raw) as PublicationJob;if(job.version!==1||job.owner!==account)throw new Error('Invalid publication record');loaded.push(job);}
 if(ticket!==epoch)return;
 items=loaded.sort((a,b)=>a.created-b.created);emit();void processQueue();
}
export function stopPublications(){epoch++;owner=undefined;if(active?.stage!=='publishing')abort?.abort();items=[];emit();}
function uuid(){return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const n=Math.floor(Math.random()*16);return(c==='x'?n:(n&3)|8).toString(16);});}
export async function enqueuePublication(account:string,payload:PublicationPayload,id=uuid(),signal?:AbortSignal){
 const check=()=>{if(signal?.aborted)throw Object.assign(new Error("Cancelled"),{code:"MEDIA_CANCELLED"});};
 await restoring;check();const ticket=epoch;await verify(account,ticket);
 const existing=items.find(j=>j.id===id);if(existing)return existing;
 const job:PublicationJob={version:1,id,owner:account,payload:JSON.parse(JSON.stringify(payload)),stage:'queued',progress:0,created:Date.now()};
 if(!FileSystem.documentDirectory)throw new Error('Draft storage unavailable');
 const directory=`${FileSystem.documentDirectory}publication-jobs/${account}/${id}/`;
 await FileSystem.makeDirectoryAsync(directory,{intermediates:true});
 const retain=async(uri:string,index:number)=>{check();if(/^https?:\/\//.test(uri))return uri;const ext=/\.([a-z0-9]{2,5})(?:\?|$)/i.exec(uri)?.[1]??'bin';const target=`${directory}${index}.${ext}`;await FileSystem.copyAsync({from:uri,to:target});return target;};
 if(job.payload.kind==='story'){const draft=await loadStoryBatchDraft(account,job.payload.batchId)??await loadStoryBatchDraft(account);if(!draft||draft.id!==job.payload.batchId)throw new Error('Story draft unavailable');job.payload.uri=draft.uri;job.payload.mediaType=draft.mediaType;}
 if(job.payload.kind==='hub')job.payload.input.imageUris=await Promise.all((job.payload.input.imageUris??[]).map(retain));
 if(job.payload.kind==='channel')for(const [index,media] of (job.payload.draft.media??[]).entries())media.uri=await retain(media.uri,index);
 check();await verify(account,ticket);check();try{await persist(job);}catch(error){const recorded=await AsyncStorage.getItem(prefix(account)+id);if(recorded!==JSON.stringify(job))throw error;}
 // The durable queue owns the story before its composer pointer is detached.
 if(job.payload.kind==='channel')await detachQueuedChannel(account,job.payload.channelId,job.id).catch(()=>undefined);
 if(job.payload.kind==='story')await detachQueuedStory(account,job.payload.batchId).catch(()=>undefined);
 if(ticket!==epoch)throw new Error('Account changed');
 items=[...items.filter(j=>j.id!==id),job];emit();void processQueue();return job;
}
async function processQueue(){
 if(running||!owner)return;running=true;
 try{while(owner){const account=owner,ticket=epoch;const job=items.find(j=>['queued','preparing','uploading','publishing'].includes(j.stage));if(!job)break;active=job;abort=new AbortController();
  const stage=(next:PublicationJob['stage'],value=0)=>{if(ticket!==epoch)return;job.stage=next;job.progress=Math.max(0,Math.min(next==='publishing' ? .99 : 1,value));emit();};
  try{await verify(account,ticket);stage('preparing');await persist(job);const payload=job.payload;let result:unknown;
   if(payload.kind==='hub')result=await createCommunityPost({...payload.input,publicationId:job.id,expectedOwner:account,preparationSignal:abort.signal,onPreparationProgress:p=>stage('preparing',p),onMediaProgress:(done,total)=>stage('uploading',total?done/total:0),onPublishing:()=>stage('publishing')});
   else if(payload.kind==='channel')await publishChannelDraft(account,payload.channelId,payload.draft,payload.name,{queued:true,signal:abort.signal,onProgress:(phase,p)=>stage(phase==='prepare'?'preparing':phase==='upload'?'uploading':'publishing',p)});
   else {await publishStoryBatch(account,payload.batchId,{signal:abort.signal,onStage:s=>stage(s),onProgress:p=>stage(job.stage,p)});result=await loadCommunityStories().catch(()=>undefined);}
   job.stage='sent';job.progress=1;await persist(job);if(ticket===epoch){emit();results.forEach(fn=>{try{fn(job,result);}catch{/* Presentation cannot invalidate confirmed publication. */}});}
  }catch(error){job.stage=abort.signal.aborted?'cancelled':'failed';const code=(error as {code?:unknown})?.code;job.failure=typeof code==='string'&&/^[A-Z0-9_]{1,40}$/.test(code)?code:'REQUEST_FAILED';await persist(job).catch(()=>undefined);if(ticket===epoch)emit();}
  finally{active=undefined;abort=undefined;}
 }}finally{running=false;if(owner&&items.some(j=>j.stage==='queued'))void processQueue();}
}
export async function retryPublication(id:string){const job=items.find(j=>j.id===id);if(!job||job.owner!==owner||!['failed','cancelled'].includes(job.stage))return;job.stage='queued';job.failure=undefined;try{await persist(job);}catch(error){job.stage='failed';throw error;}emit();void processQueue();}
export async function cancelPublication(id:string){const job=items.find(j=>j.id===id);if(!job||job.stage==='publishing'||job.stage==='sent')return;if(active===job){abort?.abort();return;}job.stage='cancelled';await persist(job);emit();}

export async function dismissPublication(id:string){const job=items.find(j=>j.id===id);if(!job||job.stage!=="sent")return;await AsyncStorage.removeItem(prefix(job.owner)+id);if(job.payload.kind==="story")await releaseQueuedStory(job.owner,job.payload.batchId).catch(()=>undefined);items=items.filter(j=>j!==job);emit();if(FileSystem.documentDirectory)await FileSystem.deleteAsync(`${FileSystem.documentDirectory}publication-jobs/${job.owner}/${job.id}/`,{idempotent:true}).catch(()=>undefined);}
