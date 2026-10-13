import { ChannelPostMedia } from "../components/ChannelPostMedia";
import { ChannelPostInteractions } from "../components/ChannelPostInteractions";
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useAuth } from "../data/auth";
import { loadChannelPost, type ChannelPost } from "../data/channels";
import type { RootStackParamList } from "../navigation";

export function ChannelPostDetailScreen() {
  const { params } = useRoute<RouteProp<RootStackParamList,"ChannelPostDetail">>();
  const navigation = useNavigation(); const { user } = useAuth(); const { t } = useTranslation();
  const generation = useRef(0); const [post,setPost] = useState<ChannelPost>();
  const [owner,setOwner] = useState<string>(); const [loading,setLoading] = useState(true);
  const [failed,setFailed] = useState(false);
  const load = useCallback(async () => {
    const version=++generation.current;setLoading(true);setFailed(false);
    try { const next=await loadChannelPost(params.channelId,params.postId);if(version!==generation.current)return;setPost(next ?? undefined);setOwner(user?.id); }
    catch { if(version===generation.current){setPost(undefined);setFailed(true);} }
    finally { if(version===generation.current)setLoading(false); }
  },[params.channelId,params.postId,params.openImage,user?.id]);
  useFocusEffect(useCallback(()=>{setPost(undefined);void load();return()=>{generation.current++;};},[load]));
  const visible=owner===user?.id && post?.id===params.postId && post?.channelId===params.channelId?post:undefined;
  return <SafeAreaView style={{flex:1,backgroundColor:"#F5F0EB"}}>
    <Pressable accessibilityRole="button" onPress={()=>navigation.goBack()} style={{minHeight:48,padding:16}}><Text>{t("chatUi.back")}</Text></Pressable>
    <ScrollView contentContainerStyle={{padding:18,gap:16}}>
      {loading?<ActivityIndicator/>:visible?<View style={{padding:16,gap:14,borderRadius:20,backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E6DDF1"}}>{visible.authorAvatar?<Image source={{uri:visible.authorAvatar}} style={{width:36,height:36,borderRadius:18}}/>:null}<Text style={{fontSize:18,fontWeight:"700"}}>{visible.authorName || t("chatUi.member")}</Text><Text style={{fontSize:16,color:"#494454"}}>{visible.content}</Text><ChannelPostMedia key={visible.id} id={visible.id} items={visible.mediaItems ?? (visible.mediaUrl?[{type:"image",uri:visible.mediaUrl}]:[])} play initiallyOpen={Boolean(params.openImage)}/><ChannelPostInteractions post={visible} onChanged={()=>void load()} onDeleted={()=>navigation.goBack()}/></View>:<Text>{t(failed?"channelsRepair.loadError":"savedPosts.unavailable")}</Text>}
      {failed?<Pressable accessibilityRole="button" onPress={()=>void load()} style={{minHeight:48,padding:12}}><Text>{t("common.retry")}</Text></Pressable>:null}
    </ScrollView>

  </SafeAreaView>;
}
