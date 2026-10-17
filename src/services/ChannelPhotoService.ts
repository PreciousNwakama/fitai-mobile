import * as FileSystem from "expo-file-system/legacy";
import {supabase} from "../lib/supabase";
import {channelClient} from "./ChannelEngagementService";
import {uploadCommunityFile} from "./CommunityUploadService";

export type ChannelPhotoSelection={uri:string;id:string;mimeType:string;extension:string};
export const newChannelId=()=>`channel-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const prefix="storage://channel-photos/";
export async function retainChannelProfilePhoto(account:string,uri:string,mimeType="image/jpeg"):Promise<ChannelPhotoSelection>{
 await channelClient(account);
 const extension=({"image/jpeg":"jpg","image/png":"png","image/webp":"webp"} as Record<string,string>)[mimeType];
 if(!extension||!FileSystem.documentDirectory)throw Error("Photo unavailable");
 const id=`photo-${Date.now()}-${Math.random().toString(36).slice(2)}`,directory=`${FileSystem.documentDirectory}channel-photos/${account}/`;
 await FileSystem.makeDirectoryAsync(directory,{intermediates:true});
 const destination=`${directory}${id}.${extension}`;
 await FileSystem.copyAsync({from:uri,to:destination});
 return {uri:destination,id,mimeType,extension};
}
export async function uploadChannelProfilePhoto(account:string,target:string,photo:ChannelPhotoSelection){
 const client=await channelClient(account);
 const info=await FileSystem.getInfoAsync(photo.uri);
 if(!info.exists||!Number.isFinite(info.size)||info.size<=0||info.size>10*1024*1024)throw Error("Photo unavailable or too large");
 const path=`${account}/${target}/${photo.id}.${photo.extension}`;
 const existing=await client.storage.from("channel-photos").exists(path);
 if(existing.error&&!['400','404'].includes(String(existing.error.status)))throw existing.error;
 if(existing.data!==true)await uploadCommunityFile(photo.uri,path,photo.mimeType,undefined,"channel-photos");
 await channelClient(account);
 return {path,reference:prefix+path};
}
export async function resolveChannelPhoto(reference?:string|null){
 if(!reference)return "";
 if(!reference.startsWith(prefix))return /^https:\/\//.test(reference)?reference:"";
 if(!supabase)return "";
 const {data,error}=await supabase.storage.from("channel-photos").createSignedUrl(reference.slice(prefix.length),600);
 if(error)throw error;
 return data?.signedUrl??"";
}
export async function setChannelProfilePhoto(account:string,target:string,photo:ChannelPhotoSelection|null){
 const client=await channelClient(account);
 const uploaded=photo?await uploadChannelProfilePhoto(account,target,photo):undefined;
 const {error}=await client.rpc("set_channel_photo",{target,path:uploaded?.path??null});
 if(error)throw error;
 await channelClient(account);
}
