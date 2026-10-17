import { useEvent } from "expo";
import { refreshChannelMedia } from "../services/ChannelMediaService";
import { GestureHandlerRootView, ScrollView as GestureScrollView } from "react-native-gesture-handler";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AppState, Image, Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useIsFocused } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { useVideoPlayer, VideoView } from "expo-video";
import { PostMediaCarousel } from "../screens/HubScreen/components/CommunityPostCard";
import { VideoThumbnailPreview } from "./VideoThumbnailPreview";
import { reelMediaKey } from "../utils/reelPlayback";
import type { PostMediaItem } from "../utils/communityPostMedia";

export function ChannelPostMedia({items,id,play=false,initiallyOpen=false}: {items:PostMediaItem[];id:string;play?:boolean;initiallyOpen?:boolean}) {
  const {t}=useTranslation(),focused=useIsFocused(),{width,height}=useWindowDimensions();
  const [muted,setMuted]=useState(true),[expanded,setExpanded]=useState(initiallyOpen),[index,setIndex]=useState(0),[active,setActive]=useState(AppState.currentState==="active"),[moving,setMoving]=useState(false);
  const scroll=useRef<ScrollView>(null);
  useEffect(()=>{const listener=AppState.addEventListener("change",state=>setActive(state==="active"));return()=>listener.remove();},[]);
  useEffect(()=>{if(expanded)scroll.current?.scrollTo({x:index*width,animated:false});},[expanded,width]);
  const open=(next:number)=>{setIndex(next);setExpanded(true);};
  if(!items.length)return null;
  return <View style={{borderRadius:18,overflow:"hidden",backgroundColor:"#EEE7FF"}}>
    <PostMediaCarousel items={items} feedKey={id} inlineVideoActive={play&&focused&&active&&!expanded} muted={muted} onMutedChange={setMuted} onImageTap={item=>open(Math.max(0,items.indexOf(item!)))} onVideoPress={key=>open(Math.max(0,items.findIndex((_,i)=>reelMediaKey(id,i)===key)))}/>
    <Modal visible={focused&&expanded} onRequestClose={()=>setExpanded(false)}>
      <GestureHandlerRootView style={{flex:1}}><SafeAreaView style={{flex:1,backgroundColor:"#F5F0EB"}}><Pressable accessibilityRole="button" style={{padding:18,minHeight:48}} onPress={()=>setExpanded(false)}><Text style={{color:"#6B38D4"}}>{t("common.close")}</Text></Pressable>
        <GestureScrollView ref={scroll} horizontal pagingEnabled nestedScrollEnabled disallowInterruption={false} directionalLockEnabled onScrollBeginDrag={()=>setMoving(true)} onMomentumScrollBegin={()=>setMoving(true)} onScrollEndDrag={event=>{setIndex(Math.max(0,Math.min(items.length-1,Math.round(event.nativeEvent.contentOffset.x/width))));setMoving(false);}} showsHorizontalScrollIndicator={false} contentOffset={{x:index*width,y:0}} onMomentumScrollEnd={event=>{setIndex(Math.max(0,Math.min(items.length-1,Math.round(event.nativeEvent.contentOffset.x/width))));setMoving(false);}}>
          {items.map((item,i)=><View key={item.uri+i} style={{width,height:height-160,justifyContent:"center"}}>{item.type==="image"?<ChannelImage item={item} width={width} height={height-160}/>:expanded&&focused&&active&&i===index?<ChannelVideo uri={item.uri} path={item.storagePath} paused={moving}/>:<VideoThumbnailPreview uri={item.uri} style={{flex:1}}/>}</View>)}
        </GestureScrollView><View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",padding:12}}><Pressable accessibilityRole="button" disabled={index===0} onPress={()=>{setIndex(index-1);scroll.current?.scrollTo({x:(index-1)*width,animated:false});}} style={{minHeight:48,justifyContent:"center"}}><Text style={{color:"#6B38D4"}}>{t("common.previous")}</Text></Pressable><Text accessibilityLiveRegion="polite" style={{textAlign:"center",padding:12,color:"#6B38D4"}}>{index+1} / {items.length}</Text><Pressable accessibilityRole="button" disabled={index===items.length-1} onPress={()=>{setIndex(index+1);scroll.current?.scrollTo({x:(index+1)*width,animated:false});}} style={{minHeight:48,justifyContent:"center"}}><Text style={{color:"#6B38D4"}}>{t("common.next")}</Text></Pressable></View>
      </SafeAreaView></GestureHandlerRootView>
    </Modal>
  </View>;
}
function ChannelImage({item,width,height}:{item:PostMediaItem;width:number;height:number}) {
  const {t}=useTranslation();const [uri,setUri]=useState(item.uri),[failed,setFailed]=useState(false);
  const retry=async()=>{try{setUri(item.storagePath?await refreshChannelMedia(item.storagePath):item.uri);setFailed(false);}catch{setFailed(true);}};
  return failed?<Pressable accessibilityRole="button" onPress={()=>void retry()} style={{padding:18}}><Text>{t("community.mediaLoadFailed")} {t("common.retry")}</Text></Pressable>:<Image source={{uri}} resizeMode="contain" onError={()=>setFailed(true)} style={{width,height}}/>;
}
function ChannelVideo({uri,path,paused}:{uri:string;path?:string;paused:boolean}) {
  const {t}=useTranslation();const player=useVideoPlayer(uri);
  const {status}=useEvent(player,"statusChange",{status:player.status});
  const lifetime=useRef({player,active:true});
  if(lifetime.current.player!==player){lifetime.current.active=false;lifetime.current={player,active:true};}
  const token=lifetime.current;
  useLayoutEffect(()=>{token.active=true;return()=>{token.active=false;};},[player]);
  const safely=(action:()=>void)=>{if(!token.active)return;try{action();}catch{/* Ignore a native release racing a queued callback. */}};
  useEffect(()=>safely(()=>{if(paused)player.pause();else if(status==="readyToPlay")player.play();}),[player,paused,status]);
  const retry=async()=>{try{const fresh=path?await refreshChannelMedia(path):uri;if(token.active)await player.replaceAsync(fresh);}catch{/* Preserve native error and retry control. */}};
  return status==="error"?<Pressable accessibilityRole="button" onPress={()=>void retry()} style={{padding:18}}><Text>{t("community.mediaLoadFailed")} {t("common.retry")}</Text></Pressable>:<VideoView player={player} nativeControls contentFit="contain" style={{flex:1}}/>;
}
