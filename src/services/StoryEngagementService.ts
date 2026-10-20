import { supabase } from "../lib/supabase";
export type StoryEngagement = {ownerId:string;expiresAt:string;liked:boolean;count:number|null};
export async function storyRpc<T>(name:string,owner:string,args:Record<string,unknown>):Promise<T>{
 if(!supabase)throw Error("Account unavailable");
 const {data,error}=await supabase.rpc(name,{...args,expected_user:owner});if(error)throw error;
 if((await supabase.auth.getSession()).data.session?.user.id!==owner)throw Error("Account changed");
 return data as T;
}
export const getStoryEngagement=(owner:string,story:string)=>storyRpc<StoryEngagement>("get_story_engagement",owner,{target:story});
export const setStoryLike=(owner:string,story:string,desired:boolean)=>storyRpc<StoryEngagement>("set_story_like",owner,{target:story,desired});
export const resolveStoryReply=(owner:string,story:string)=>storyRpc<{threadId:string;ownerId:string}>("resolve_story_reply",owner,{target:story});
export const getStoryReplyContext=(owner:string,message:string)=>storyRpc<{available:boolean;mediaType?:"image"|"video";expiresAt?:string}>("get_story_reply_context",owner,{message_id:message});
