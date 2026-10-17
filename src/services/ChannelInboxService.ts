import {supabase} from "../lib/supabase";
import {channelClient} from "./ChannelEngagementService";
import {resolveChannelPhoto} from "./ChannelPhotoService";
import {createMessageId} from "./MessagingService";
export const newChannelReadRequestId=createMessageId;
export type InboxChannel={id:string;title:string;category:string;avatar?:string;created_at:string;unread:number};
export type ChannelInboxCursor=Pick<InboxChannel,"id"|"created_at">;
const listeners=new Set<{account:string;notify:()=>void}>();let sequence=0;
export async function loadChannelInbox(account:string,cursor?:ChannelInboxCursor){
 const client=await channelClient(account),{data,error}=await client.rpc("channel_inbox_page",{before_time:cursor?.created_at??null,before_id:cursor?.id??null});if(error)throw error;
 const rows=data as InboxChannel[];
 const items=await Promise.all(rows.slice(0,30).map(async item=>({...item,avatar:await resolveChannelPhoto(item.avatar).catch(()=>"")})));
 await channelClient(account);return {items,next:rows.length>30?{id:items.at(-1)!.id,created_at:items.at(-1)!.created_at}:undefined};
}
export async function loadChannelUnreadTotal(account:string){const client=await channelClient(account),{data,error}=await client.rpc("channel_unread_total");if(error)throw error;await channelClient(account);return Number(data);}
export async function captureChannelReadBoundary(account:string,target:string){const client=await channelClient(account),{data,error}=await client.rpc("channel_read_boundary",{target});if(error)throw error;await channelClient(account);return String(data);}
export async function markChannelsRead(account:string,options:{ids?:string[];all?:boolean;excluded?:string[];observed?:string;requestId?:string}={}){
 const client=await channelClient(account),{data,error}=await client.rpc("mark_channels_read",{targets:options.ids??null,all_channels:options.all??false,excluded_ids:options.excluded??[],observed_boundary:options.observed??null,request_id:options.requestId??createMessageId()});if(error)throw error;await channelClient(account);
 for(const listener of listeners)if(listener.account===account)listener.notify();return data as {done:string[];failed:string[];boundary:string};
}
export function subscribeChannelInbox(account:string,onChange:()=>void){
 let active=true,timer:ReturnType<typeof setTimeout>|undefined;const notify=()=>{if(!active)return;if(timer)clearTimeout(timer);timer=setTimeout(()=>{if(active)onChange();},100);};
 const listener={account,notify};listeners.add(listener);const client=supabase,channel=client?.channel(`channel-inbox-${++sequence}`);
 for(const table of ["channel_posts","channels","channel_members","channel_read_state"])channel?.on("postgres_changes",{event:"*",schema:"public",table,...(table==="channel_read_state"?{filter:`user_id=eq.${account}`}:{})},notify);
 channel?.subscribe(status=>{if(status==="SUBSCRIBED")notify();});
 return()=>{active=false;if(timer)clearTimeout(timer);listeners.delete(listener);if(channel)void client?.removeChannel(channel);};
}
