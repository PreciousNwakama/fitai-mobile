import {ChannelCommentsSheet} from "./ChannelCommentsSheet";
import { buildChannelLink } from "../services/ChannelLinkService";
import { useCallback, useEffect, useRef, useState, useId } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Share, Text, TextInput, View } from "react-native";
import { Bookmark, Heart, MessageCircle, MoreHorizontal, Send } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useAuth } from "../data/auth";
import { supabase } from "../lib/supabase";
import type { ChannelPost } from "../data/channels";
import { createMessageId } from "../services/MessagingService";
import { savedPostState, savedPostVersion, setSavedPost, subscribeSavedPosts } from "../services/SavedPostService";
import { addPersistedChannelComment, deletePersistedChannelComment, deletePersistedChannelPost, editPersistedChannelComment, loadChannelComments, mergeChannelLike, readChannelPostState, reportChannelPost, requestChannelLike, subscribeChannelLikes, updateChannelPost, type ChannelCommentRecord, type ChannelPostState } from "../services/ChannelEngagementService";

export function ChannelPostInteractions({post,onChanged,onDeleted,optionsRequest=0,hideOptionsButton=false}:{post:ChannelPost;onChanged:()=>void;onDeleted:()=>void;optionsRequest?:number;hideOptionsButton?:boolean}){
  const {user}=useAuth(),{t,i18n}=useTranslation(),owner=user?.id;
  const instance=useId();
  const scope=useRef("");scope.current=`${owner}|${post.id}`;
  const alive=useRef(true),removed=useRef(false);
  const generation=useRef(0),callbacks=useRef({onChanged,onDeleted});callbacks.current={onChanged,onDeleted};
  const currentPost=useRef(post);currentPost.current=post;
  const [state,setState]=useState<ChannelPostState|null>(),[stateScope,setStateScope]=useState("");
  const [failed,setFailed]=useState(false),[,redraw]=useState(0),[menu,setMenu]=useState(false),[reporting,setReporting]=useState(false),[commentsOpen,setCommentsOpen]=useState(false);
  const [edit,setEdit]=useState<{id?:string;text:string}>();
  const [busy,setBusy]=useState(false),running=useRef(false);
  const notifyRemoved=()=>{if(alive.current&&!removed.current){removed.current=true;callbacks.current.onDeleted();}};
  const visibleState=stateScope===scope.current?state:undefined;
  const refresh=useCallback(async()=>{
    if(!owner)return;const version=++generation.current,bound=scope.current,saveVersion=savedPostVersion(owner,post.id,"channel_post");
    try{const next=await readChannelPostState(owner,post.id);if(version!==generation.current||bound!==scope.current)return;
      setState(previous=>next?{...next,saved:saveVersion===savedPostVersion(owner,post.id,"channel_post")?next.saved:previous?.saved??next.saved}:null);setStateScope(bound);setFailed(false);if(!next&&alive.current)notifyRemoved();
    }catch{if(version===generation.current&&bound===scope.current)setFailed(true);}
  },[owner,post.id]);
  const previousPost=useRef(post);
  useEffect(()=>{if(previousPost.current!==post){previousPost.current=post;void refresh();}},[post,refresh]);
  useEffect(()=>{
    alive.current=true;removed.current=false; const bound=scope.current;
    setBusy(false);setState(undefined);setStateScope("");setMenu(false);setReporting(false);setCommentsOpen(false);setEdit(undefined);void refresh();
    const offLike=subscribeChannelLikes((account,id)=>{if(account===owner&&id===post.id){redraw(value=>value+1);void refresh();}});
    const offSave=subscribeSavedPosts((account,id,saved,kind)=>{if(account===owner&&id===post.id&&kind==="channel_post")setState(current=>current?{...current,saved}:current);});
    const realtime=supabase?.channel(`channel-post:${owner}:${post.id}:${instance}`).on("postgres_changes",{event:"*",schema:"public",table:"channel_posts",filter:`id=eq.${post.id}`},payload=>{
      if(scope.current!==bound||!alive.current)return;
      void refresh();const row=payload.new as Record<string,unknown>;if(payload.eventType==="DELETE")notifyRemoved();else if(row.content!==currentPost.current.content||row.pinned!==currentPost.current.pinned||row.comments_enabled!==currentPost.current.commentsEnabled)callbacks.current.onChanged();
    }).on("postgres_changes",{event:"*",schema:"public",table:"channel_post_comments",filter:`post_id=eq.${post.id}`},()=>{void refresh();}).subscribe();
    return()=>{alive.current=false;generation.current++;offLike();offSave();if(realtime&&supabase)void supabase.removeChannel(realtime);};
  },[owner,post.id,refresh,instance]);
  useEffect(()=>{if(optionsRequest)setMenu(true);},[optionsRequest]);
  const error=()=>{if(alive.current && scope.current===`${owner}|${post.id}`)Alert.alert(t("common.error"),t("chatUi.tryAgain"));};
  const run=async(work:()=>Promise<void>)=>{if(running.current)return;running.current=true;setBusy(true);const bound=scope.current;
    try{await work();if(alive.current && bound===scope.current)await refresh();}catch{if(alive.current && bound===scope.current)error();}finally{running.current=false;if(alive.current && bound===scope.current)setBusy(false);}
  };
  const changed=()=>{if(alive.current&&scope.current===`${owner}|${post.id}`)callbacks.current.onChanged();};
  const deleted=()=>{if(alive.current&&scope.current===`${owner}|${post.id}`)notifyRemoved();};
  const close=()=>{setMenu(false);setReporting(false);setCommentsOpen(false);setEdit(undefined);};
  const button=(label:string,onPress:()=>void,disabled=false)=> <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={{minHeight:48,padding:12}}><Text style={{color:disabled?"#8F8997":"#6B38D4",fontSize:15}}>{label}</Text></Pressable>;
  const openComments=()=>setCommentsOpen(true);
  const liked=owner&&visibleState?mergeChannelLike(owner,{id:post.id,...visibleState}):undefined;
  const saved=owner&&visibleState?savedPostState(owner,post.id,visibleState.saved,"channel_post"):false;
  const number=(value:number)=>new Intl.NumberFormat(i18n.language).format(value);
  const removePost=()=>Alert.alert(t("community.deletePost"),t("community.deletePostConfirm"),[{text:t("common.cancel"),style:"cancel"},{text:t("common.delete"),style:"destructive",onPress:()=>{if(owner)void run(async()=>{await deletePersistedChannelPost(owner,post.id);deleted();});}}],{cancelable:true});
  const report=(reason:"spam"|"harassment"|"unsafe"|"other")=>{if(owner)void run(async()=>{await reportChannelPost(owner,post.id,reason);if(alive.current&&scope.current===`${owner}|${post.id}`){setReporting(false);Alert.alert(t("chatUi.reportReceived"),t("channelEngagement.reportReceived"));}});};
  const saveEdit=()=>{if(!owner||!edit)return;const value=edit,bound=scope.current;void run(async()=>{await updateChannelPost(owner,post.id,{content:value.text.trim()});if(scope.current!==bound)return;setEdit(undefined);changed();});};
  return <View style={{gap:8}}>
    {visibleState?<View style={{flexDirection:"row",alignItems:"center",flexWrap:"wrap",gap:12}}>
      <Pressable accessibilityRole="button" accessibilityLabel={t(liked?.liked?"channelEngagement.unlike":"community.like")} accessibilityState={{disabled:!visibleState.canReact}} disabled={!visibleState.canReact} onPress={()=>{if(owner&&visibleState){const latest=mergeChannelLike(owner,{id:post.id,...visibleState});requestChannelLike(owner,latest,!latest.liked,error);}}} style={{minHeight:48,flexDirection:"row",alignItems:"center",gap:6}}><Heart size={21} color={liked?.liked?"#E45C74":"#494454"} fill={liked?.liked?"#E45C74":"transparent"}/><Text>{number(liked?.likes??visibleState.likes)}</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={t("community.comment")} onPress={openComments} style={{minHeight:48,flexDirection:"row",alignItems:"center",gap:6}}><MessageCircle size={21} color="#494454"/><Text>{number(visibleState.comments)}</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={t(saved?"savedPosts.remove":"common.save")} accessibilityState={{disabled:!visibleState.canSave && !saved}} disabled={!visibleState.canSave && !saved} onPress={()=>{if(owner&&visibleState){const previous=savedPostState(owner,post.id,visibleState.saved,"channel_post");void setSavedPost(owner,post.id,!previous,previous,"channel_post").catch(error);}}} style={{minHeight:48,flexDirection:"row",alignItems:"center",gap:6}}><Bookmark size={21} color="#6B38D4" fill={saved?"#6B38D4":"transparent"}/><Text>{t(saved?"savedPosts.title":"common.save")}</Text></Pressable>
<Pressable accessibilityRole="button" accessibilityLabel={t("community.share")} onPress={()=>{void Share.share({message:buildChannelLink({channelId:post.channelId,postId:post.id})}).catch(error);}} style={{minWidth:48,minHeight:48,alignItems:"center",justifyContent:"center"}}><Send size={21} color="#6B38D4"/></Pressable>
      {!hideOptionsButton ? <Pressable accessibilityRole="button" accessibilityLabel={t("channelEngagement.postOptions")} onPress={()=>setMenu(true)} style={{minHeight:48,minWidth:48,alignItems:"center",justifyContent:"center"}}><MoreHorizontal size={23} color="#494454"/></Pressable> : null}
    </View>:failed?button(t("common.retry"),()=>void refresh()):visibleState===null?<Text>{t("savedPosts.unavailable")}</Text>:<ActivityIndicator/>}
    {visibleState&&!visibleState.canReact&&!visibleState.canComment?<Text style={{color:"#494454"}}>{t("channelEngagement.memberOnly")}</Text>:null}
    <Modal transparent visible={stateScope===scope.current&&(menu||reporting||Boolean(edit))} animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS==="ios"?"padding":"height"} style={{flex:1,justifyContent:"center",padding:18,backgroundColor:"rgba(26,26,46,0.45)"}}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("common.close")} onPress={close} style={{position:"absolute",top:0,bottom:0,left:0,right:0}}/>
        <View accessibilityViewIsModal style={{backgroundColor:"#FCFAFD",borderRadius:22,padding:16,maxHeight:"90%",gap:8}}>
          {button(t("common.close"),close)}
          {reporting?<><Text style={{fontSize:20,fontWeight:"700"}}>{t("channelEngagement.reportPost")}</Text>{(["spam","harassment","unsafe","other"] as const).map(reason=><View key={reason}>{button(t(reason==="unsafe"?"chatUi.unsafeContent":`chatUi.${reason}`),()=>report(reason),busy)}</View>)}</>:edit?<><TextInput accessibilityLabel={t("common.edit")} editable={!busy} multiline value={edit.text} maxLength={edit.id?4000:10000} onChangeText={text=>setEdit({...edit,text})} style={{minHeight:100,padding:12,color:"#1A1A2E",backgroundColor:"#EEE7FF",borderRadius:12}}/>{button(t(busy?"common.saving":"common.save"),saveEdit,busy||(!edit.text.trim()&&(Boolean(edit.id)||!post.mediaUrl)))}</>:<>
            {visibleState === undefined ? <ActivityIndicator/> : visibleState === null ? <Text>{t("savedPosts.unavailable")}</Text> : visibleState.canManage?<>{button(t("common.edit"),()=>{setMenu(false);setEdit({text:post.content});},busy)}{button(t(post.pinned?"channelEngagement.unpinPost":"channelEngagement.pinPost"),()=>{setMenu(false);if(owner)void run(async()=>{await updateChannelPost(owner,post.id,{pinned:!post.pinned});changed();});},busy)}{button(t(post.commentsEnabled?"channelEngagement.commentsOff":"channelEngagement.commentsOn"),()=>{setMenu(false);if(owner)void run(async()=>{await updateChannelPost(owner,post.id,{comments_enabled:!post.commentsEnabled});callbacks.current.onChanged();});},busy)}{button(t("common.delete"),()=>{setMenu(false);removePost();},busy)}</>:button(t("channelEngagement.reportPost"),()=>{setMenu(false);setReporting(true);},busy)}
          </>}
        </View>
      </KeyboardAvoidingView>
    </Modal>
    <ChannelCommentsSheet key={scope.current} post={post} visible={commentsOpen&&stateScope===scope.current} state={visibleState} onClose={()=>setCommentsOpen(false)} onChanged={()=>void refresh()}/>
  </View>;
}
