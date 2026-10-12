import { ChannelPostInteractions } from "../components/ChannelPostInteractions";
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, Text } from "react-native";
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
  const [failed,setFailed] = useState(false); const [image,setImage] = useState(false);
  const load = useCallback(async () => {
    const version=++generation.current;setLoading(true);setFailed(false);
    try { const next=await loadChannelPost(params.channelId,params.postId);if(version!==generation.current)return;setPost(next ?? undefined);setOwner(user?.id); }
    catch { if(version===generation.current){setPost(undefined);setFailed(true);} }
    finally { if(version===generation.current)setLoading(false); }
  },[params.channelId,params.postId,params.openImage,user?.id]);
  useFocusEffect(useCallback(()=>{setPost(undefined);setImage(Boolean(params.openImage));void load();return()=>{generation.current++;setImage(false);};},[load]));
  const visible=owner===user?.id && post?.id===params.postId && post?.channelId===params.channelId?post:undefined;
  return <SafeAreaView style={{flex:1,backgroundColor:"#F5F0EB"}}>
    <Pressable accessibilityRole="button" onPress={()=>navigation.goBack()} style={{minHeight:48,padding:16}}><Text>{t("chatUi.back")}</Text></Pressable>
    <ScrollView contentContainerStyle={{padding:18,gap:16}}>
      {loading?<ActivityIndicator/>:visible?<><Text style={{fontSize:18,fontWeight:"700"}}>{visible.authorName || t("chatUi.member")}</Text><Text style={{fontSize:16,color:"#494454"}}>{visible.content}</Text>{visible.mediaUrl?<Pressable accessibilityRole="button" accessibilityLabel={t("channelsRepair.openImage")} onPress={()=>setImage(true)}><Image onError={()=>setFailed(true)} source={{uri:visible.mediaUrl}} resizeMode="contain" style={{width:"100%",height:350}}/></Pressable>:null}<ChannelPostInteractions post={visible} onChanged={()=>void load()} onDeleted={()=>navigation.goBack()}/></>:<Text>{t(failed?"channelsRepair.loadError":"savedPosts.unavailable")}</Text>}
      {failed?<Pressable accessibilityRole="button" onPress={()=>void load()} style={{minHeight:48,padding:12}}><Text>{t("common.retry")}</Text></Pressable>:null}
    </ScrollView>
    <Modal visible={image && Boolean(visible?.mediaUrl)} onRequestClose={()=>setImage(false)}><SafeAreaView style={{flex:1,backgroundColor:"#111"}}><Pressable accessibilityRole="button" onPress={()=>setImage(false)} style={{minHeight:48,padding:16}}><Text style={{color:"white"}}>{t("common.close")}</Text></Pressable><Image source={{uri:visible?.mediaUrl}} style={{flex:1}} resizeMode="contain"/></SafeAreaView></Modal>
  </SafeAreaView>;
}
