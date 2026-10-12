import { supabase } from "../lib/supabase";
import { CommentLikeIntents, type CommentLike } from "../utils/commentLikes";

export type ChannelPostState = { liked: boolean; likes: number; saved: boolean; comments: number; canManage: boolean; canSave: boolean; canReact: boolean; canComment: boolean };
export type ChannelCommentRecord = { id: string; post_id: string; user_id: string; author_name: string; text: string; created_at: string };
const listeners = new Set<(owner: string,id:string) => void>();
const controllers = new Map<string, CommentLikeIntents>();
const versions = new Map<string,number>();
const failures = new Map<string,()=>void>();
export function channelLikeVersion(owner: string,id:string) { return versions.get(owner+":"+id) ?? 0; }
function controller(owner: string,id:string) {
  let current=controllers.get(owner+":"+id);
  if(!current){current=new CommentLikeIntents(()=>{versions.set(owner+":"+id,channelLikeVersion(owner,id)+1);listeners.forEach(listener=>listener(owner,id));},()=>failures.get(owner+":"+id)?.());controllers.set(owner+":"+id,current);}
  return current;
}
export function subscribeChannelLikes(listener:(owner:string,id:string)=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}
export function mergeChannelLike<T extends CommentLike>(owner:string,post:T){return controller(owner,post.id).merge([post])[0];}
export async function channelClient(owner:string){
  if(!supabase)throw new Error("Account unavailable");
  const {data,error}=await supabase.auth.getUser();
  if(error||!owner||data.user?.id!==owner)throw new Error("Account changed");
  return supabase;
}
export async function readChannelPostState(owner:string,id:string):Promise<ChannelPostState|null>{
  const client=await channelClient(owner),version=channelLikeVersion(owner,id);
  const {data,error}=await client.rpc("get_channel_post_state",{target:id});
  if(error)throw error;await channelClient(owner);
  if(version===channelLikeVersion(owner,id)&&!mergeChannelLike(owner,{id}).likePending)controller(owner,id).forget(id);
  return data;
}
export function requestChannelLike(owner:string,post:CommentLike,desired:boolean,onFailure:()=>void){
  failures.set(owner+":"+post.id,onFailure);controller(owner,post.id).request(post,desired,async(id,value)=>{
    const client=await channelClient(owner);
    const result=value?await client.from("channel_post_likes").upsert({post_id:id,user_id:owner},{onConflict:"post_id,user_id",ignoreDuplicates:true}):await client.from("channel_post_likes").delete().eq("post_id",id).eq("user_id",owner);
    if(result.error)throw result.error;await channelClient(owner);
  });
}
export async function loadChannelComments(owner:string,postId:string,before?:{time:string;id:string}){
  const client=await channelClient(owner);
  let query=client.from("channel_post_comments").select("*").eq("post_id",postId).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(31);
  if(before){if(!/^[\dTZ:+. -]+$/.test(before.time)||! /^[0-9a-f-]{36}$/i.test(before.id))throw new Error("Invalid cursor");query=query.or(`created_at.lt.${before.time},and(created_at.eq.${before.time},id.lt.${before.id})`);}
  const {data,error}=await query;if(error)throw error;await channelClient(owner);
  const rows=(data??[]) as ChannelCommentRecord[],last=rows[29];
  return {items:rows.slice(0,30),next:rows.length>30?{time:last.created_at,id:last.id}:undefined};
}
export async function addPersistedChannelComment(owner:string,postId:string,id:string,text:string){
  const client=await channelClient(owner);
  const existing=await client.from("channel_post_comments").select("id,text").eq("id",id).eq("post_id",postId).eq("user_id",owner).maybeSingle();
  if(existing.error)throw existing.error;
  if(existing.data){if(existing.data.text!==text.trim())throw new Error("Comment identifier changed");await channelClient(owner);return;}
  const {error}=await client.from("channel_post_comments").upsert({id,post_id:postId,user_id:owner,text:text.trim()},{onConflict:"id",ignoreDuplicates:true});
  if(error)throw error;await channelClient(owner);
}
export async function editPersistedChannelComment(owner:string,id:string,text:string){
  const client=await channelClient(owner);const {data,error}=await client.from("channel_post_comments").update({text:text.trim()}).eq("id",id).eq("user_id",owner).select("id").maybeSingle();
  if(error||!data)throw error??new Error("Comment unavailable");await channelClient(owner);
}
export async function deletePersistedChannelComment(owner:string,id:string){
  const client=await channelClient(owner);const {data,error}=await client.from("channel_post_comments").delete().eq("id",id).select("id").maybeSingle();
  if(error||!data)throw error??new Error("Comment unavailable");await channelClient(owner);
}
export async function updateChannelPost(owner:string,id:string,changes:{content?:string;pinned?:boolean;comments_enabled?:boolean}){
  const client=await channelClient(owner);const {data,error}=await client.from("channel_posts").update(changes).eq("id",id).select("id").maybeSingle();
  if(error||!data)throw error??new Error("Post unavailable");await channelClient(owner);
}
export async function deletePersistedChannelPost(owner:string,id:string){
  const client=await channelClient(owner);const {data,error}=await client.from("channel_posts").delete().eq("id",id).select("id").maybeSingle();
  if(error||!data)throw error??new Error("Post unavailable");await channelClient(owner);
}
export async function reportChannelPost(owner:string,id:string,reason:"spam"|"harassment"|"unsafe"|"other"){
  const client=await channelClient(owner);const {error}=await client.from("channel_post_reports").upsert({post_id:id,reporter_id:owner,reason},{onConflict:"reporter_id,post_id",ignoreDuplicates:true});
  if(error)throw error;await channelClient(owner);
}
