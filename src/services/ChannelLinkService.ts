import AsyncStorage from "@react-native-async-storage/async-storage";
import { channelClient } from "./ChannelEngagementService";
export type ChannelLinkTarget={channelId:string;postId?:string};
const key="peefit:pending-channel-link:v1";
export const validChannelId=(value:unknown):value is string=>typeof value==="string"&&/^[a-z0-9][a-z0-9_-]{0,255}$/i.test(value);
export function validChannelTarget(target:ChannelLinkTarget){return validChannelId(target.channelId)&&(target.postId===undefined||validChannelId(target.postId));}
export function buildChannelLink(target:ChannelLinkTarget){if(!validChannelTarget(target))throw Error("Invalid channel link");return `peefit://channel/${encodeURIComponent(target.channelId)}${target.postId?`/${encodeURIComponent(target.postId)}`:""}`;}
export function parseChannelLink(value:string):ChannelLinkTarget|null{
 try{const url=new URL(value.trim());if(url.username||url.password||url.port||url.search||url.hash)return null;
  let parts=url.pathname.split("/").filter(Boolean);
  if(url.protocol==="https:"&&["peefit.com","www.peefit.com"].includes(url.hostname)){if(parts.shift()!=="channel")return null;}
  else if(url.protocol!=="peefit:"||url.hostname!=="channel")return null;
  if(parts.length<1||parts.length>2)return null;const target={channelId:decodeURIComponent(parts[0]),...(parts[1]?{postId:decodeURIComponent(parts[1])}:{})};return validChannelTarget(target)?target:null;
 }catch{return null;}
}
let writes:Promise<unknown>=Promise.resolve();
export async function savePendingChannelLink(target:ChannelLinkTarget){if(!validChannelTarget(target))throw Error("Invalid link");const pending={...target,id:`${Date.now()}-${Math.random()}`};const task=writes.catch(()=>undefined).then(()=>AsyncStorage.setItem(key,JSON.stringify(pending)));writes=task;await task;return pending;}
export async function readPendingChannelLink():Promise<(ChannelLinkTarget&{id:string})|null>{await writes.catch(()=>undefined);const raw=await AsyncStorage.getItem(key);if(!raw)return null;try{const value=JSON.parse(raw);return validChannelTarget(value)&&typeof value.id==="string"?value:null;}catch{return null;}}
export async function clearPendingChannelLink(id:string){const task=writes.catch(()=>undefined).then(async()=>{const raw=await AsyncStorage.getItem(key);if(raw&&JSON.parse(raw).id===id)await AsyncStorage.removeItem(key);});writes=task;await task;}
export async function resolveChannelLink(owner:string,target:ChannelLinkTarget){if(!validChannelTarget(target))return null;const client=await channelClient(owner);const result=await client.rpc("resolve_channel_link",{target:target.channelId,requested_post:target.postId??null});if(result.error)throw result.error;await channelClient(owner);return result.data?.channelId===target.channelId&&(result.data.postId??undefined)===target.postId?target:null;}
