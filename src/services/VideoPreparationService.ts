import * as FileSystem from "expo-file-system/legacy";
import NativeMedia from "../../modules/fitai-media-preparation/src";
import {prepareOversizedVideo,VideoPreparationError} from "../utils/videoPreparation";
export function preparePostVideo(uri:string,options:{force?:boolean;maxBytes?:number;signal?:AbortSignal;onProgress?:(progress:number)=>void}={}){
  const native=()=>{if(!NativeMedia)throw new VideoPreparationError("MEDIA_UPDATE_REQUIRED");return NativeMedia;};
  return prepareOversizedVideo(uri,options,{
    size:async source=>{const info=await FileSystem.getInfoAsync(source);if(!info.exists||!Number.isFinite(info.size)||info.size<=0)throw new VideoPreparationError("MEDIA_PREPARATION_FAILED");return info.size;},
    metadata:async source=>{try{return await native().metadataAsync(source);}catch(error){if(error instanceof VideoPreparationError)throw error;throw new VideoPreparationError("MEDIA_PREPARATION_FAILED");}},
    remove:source=>FileSystem.deleteAsync(source,{idempotent:true}),
    compress:async(source,bitrate,{signal,onProgress})=>{
      const module=native();if(!FileSystem.cacheDirectory)throw new VideoPreparationError("MEDIA_PREPARATION_FAILED");
      const id=`${Date.now()}-${Math.random().toString(36).slice(2)}`,directory=`${FileSystem.cacheDirectory}peefit-prepared/`,output=`${directory}${id}.mp4`;
      await FileSystem.makeDirectoryAsync(directory,{intermediates:true});if(signal?.aborted)throw new VideoPreparationError("MEDIA_CANCELLED");
      const cancel=()=>{void module.cancelAsync(id).catch(()=>undefined);};signal?.addEventListener("abort",cancel,{once:true});
      let active=true,polling=false,lastProgress=0;const poll=setInterval(()=>{if(polling)return;polling=true;void module.progressAsync(id).then(progress=>{if(active&&!signal?.aborted&&Number.isFinite(progress)){lastProgress=Math.max(lastProgress,Math.max(0,Math.min(.99,progress)));onProgress?.(lastProgress);}}).catch(()=>undefined).finally(()=>{polling=false;});},250);
      try{return await module.prepareAsync(id,source,output,bitrate);}
      catch(error){await FileSystem.deleteAsync(output,{idempotent:true}).catch(()=>undefined);throw new VideoPreparationError(signal?.aborted?"MEDIA_CANCELLED":"MEDIA_PREPARATION_FAILED");}
      finally{active=false;clearInterval(poll);signal?.removeEventListener("abort",cancel);}
    }
  });
}
