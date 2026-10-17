export const MAX_COMMUNITY_FILE_BYTES=100*1024*1024;
export type VideoInfo={durationMs:number;width:number;height:number;hasAudio:boolean};
export type PreparationOptions={force?:boolean;maxBytes?:number;signal?:AbortSignal;onProgress?:(progress:number)=>void};
export class VideoPreparationError extends Error {constructor(public code:string){super(code);}}
export async function prepareOversizedVideo(uri:string,options:PreparationOptions,deps:{size(uri:string):Promise<number>;metadata(uri:string):Promise<VideoInfo>;compress(uri:string,bitrate:number,options:PreparationOptions):Promise<VideoInfo&{uri:string}>;remove(uri:string):Promise<void>}){
  const cancelled=()=>{if(options.signal?.aborted)throw new VideoPreparationError("MEDIA_CANCELLED");};
  const maxBytes=options.maxBytes??MAX_COMMUNITY_FILE_BYTES;
  if(!Number.isFinite(maxBytes)||maxBytes<=0||maxBytes>MAX_COMMUNITY_FILE_BYTES)throw new VideoPreparationError("MEDIA_TOO_LARGE");
  cancelled();const size=await deps.size(uri);cancelled();
  if(size<=maxBytes&&!options.force)return {uri,temporary:false};
  const original=await deps.metadata(uri);cancelled();
  if(!Number.isFinite(original.durationMs)||original.durationMs<=0||original.width<=0||original.height<=0)throw new VideoPreparationError("MEDIA_PREPARATION_FAILED");
  // Leave room for audio/container overhead; never trim to meet a byte limit.
  const bitrate=Math.floor(Math.min(4000000,(maxBytes*.9*8)/(original.durationMs/1000)-160000));
  if(bitrate<200000)throw new VideoPreparationError("MEDIA_TOO_LARGE");
  options.onProgress?.(0);
  const prepared=await deps.compress(uri,bitrate,options);
  try{
    cancelled();const outputSize=await deps.size(prepared.uri);cancelled();
    if(outputSize<=0||outputSize>maxBytes)throw new VideoPreparationError("MEDIA_TOO_LARGE");
    if(!Number.isFinite(prepared.durationMs)||Math.abs(prepared.durationMs-original.durationMs)>Math.max(500,original.durationMs*.001)||original.hasAudio&&!prepared.hasAudio||prepared.width<=0||prepared.height<=0)throw new VideoPreparationError("MEDIA_PREPARATION_FAILED");
    if(Math.max(prepared.width,prepared.height)>1280||Math.min(prepared.width,prepared.height)>720||Math.abs((prepared.width/prepared.height)/(original.width/original.height)-1)>.03)throw new VideoPreparationError("MEDIA_PREPARATION_FAILED");
    options.onProgress?.(1);return {uri:prepared.uri,temporary:true};
  }catch(error){await deps.remove(prepared.uri).catch(()=>undefined);throw error;}
}
