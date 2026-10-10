import { requireOptionalNativeModule } from "expo-modules-core";
export type VideoMetadata={durationMs:number;width:number;height:number;hasAudio:boolean};
export type PreparedVideo=VideoMetadata&{uri:string};
export type MediaPreparationModule={
  metadataAsync(uri:string):Promise<VideoMetadata>;
  prepareAsync(id:string,uri:string,output:string,bitrate:number):Promise<PreparedVideo>;
  prepareClipAsync?(id:string,uri:string,output:string,bitrate:number,startMs:number,endMs:number):Promise<PreparedVideo>;
  progressAsync(id:string):Promise<number>;
  cancelAsync(id:string):Promise<void>;
};
// Older installed APKs must keep running when this native module is absent.
export default requireOptionalNativeModule<MediaPreparationModule>("FitAIMediaPreparation");
