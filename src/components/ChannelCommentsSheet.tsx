import {chatT} from "../utils/chatLocalization";
import {useEffect,useMemo,useState,useId} from 'react';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../navigation';
import {useAuth} from '../data/auth';
import {useProfile} from '../data/profile';
import type {ChannelPost} from '../data/channels';
import {supabase} from '../lib/supabase';
import {ChannelCommentThread} from '../services/ChannelCommentsService';
import type {ChannelPostState} from '../services/ChannelEngagementService';
import {CommentsSheet} from './CommentsSheet';

export function ChannelCommentsSheet({post,visible,state,onClose,onChanged}:{post:ChannelPost;visible:boolean;state?:ChannelPostState|null;onClose:()=>void;onChanged:()=>void}){
 const {user}=useAuth(),{profile}=useProfile(),navigation=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),instance=useId();
 const owner=user?.id??'',thread=useMemo(()=>new ChannelCommentThread(owner,post.id),[owner,post.id,visible]);
 const [snapshot,setSnapshot]=useState(thread.state);
 useEffect(()=>{setSnapshot(thread.state);if(!visible||!owner)return;
  let live=true;const off=thread.subscribe(()=>setSnapshot(thread.state));void thread.load();
  const channel=supabase?.channel(`channel-comments:${owner}:${post.id}:${instance}`)
   .on('postgres_changes',{event:'*',schema:'public',table:'channel_post_comments',filter:`post_id=eq.${post.id}`},event=>{if(!live)return;const row=(event.eventType==='DELETE'?event.old:event.new) as {id?:string};if(row.id)void thread.changed(row.id,event.eventType==='DELETE');onChanged();})
   .on('postgres_changes',{event:'*',schema:'public',table:'channel_comment_likes'},event=>{const row=(event.eventType==='DELETE'?event.old:event.new) as {comment_id?:string};if(row.comment_id&&thread.state.items.some(c=>c.id===row.comment_id))void thread.changed(row.comment_id);})
   .subscribe(status=>{if(live&&status==='SUBSCRIBED')void thread.load();});
  return()=>{live=false;off();thread.stop();if(channel&&supabase)void supabase.removeChannel(channel);};
 },[thread,visible,owner,post.id,instance]);
 const current=snapshot===thread.state?snapshot:thread.state;
 return <CommentsSheet post={visible&&owner?{id:post.id,author:post.authorName,authorId:post.authorId,commentItems:current.items}:null}
  currentUser={{id:owner,name:profile.fullName||chatT("member"),avatar:profile.avatarUrl}}
  canComment={Boolean(state?.canComment)} canReact={Boolean(state?.canReact&&state?.canComment)} canModerate={Boolean(state?.canManage)}
  loading={current.loading} loadError={current.error} hasMore={current.more} onRetry={()=>void thread.load()} onLoadMore={()=>void thread.load(true)} onClose={onClose}
  onAddComment={async(text,parent)=>{const saved=await thread.add(text,parent);onChanged();return saved;}}
  onEditComment={(id,text)=>thread.edit(id,text)} onDeleteComment={async id=>{await thread.remove(id);onChanged();}}
  onLikeComment={(id,liked)=>thread.like(id,liked)} onPinComment={state?.canManage?(id,pinned)=>thread.pin(id,pinned):undefined}
  onOpenProfile={id=>{onClose();navigation.navigate('UserProfile',{userId:id});}}/>;
}
