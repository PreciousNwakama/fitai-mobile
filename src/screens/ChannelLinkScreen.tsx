import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";
import type { RootStackParamList } from "../navigation";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import { clearPendingChannelLink, readPendingChannelLink, resolveChannelLink, savePendingChannelLink, validChannelTarget } from "../services/ChannelLinkService";

export function ChannelLinkScreen(){
 const {params}=useRoute<RouteProp<RootStackParamList,"ChannelLink">>(),navigation=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),{user,recoveringPassword}=useAuth(),{profile}=useProfile(),{t}=useTranslation();
 const [error,setError]=useState(false),[unavailable,setUnavailable]=useState(false),[attempt,setAttempt]=useState(0),[retained,setRetained]=useState(false);
 const ready=Boolean(user&&profile.onboardingCompleted&&!recoveringPassword),target={channelId:params.channelId,...(params.postId?{postId:params.postId}:{})};
 useEffect(()=>{let active=true;setError(false);setUnavailable(false);setRetained(false);
  if(!validChannelTarget(target)){setUnavailable(true);return;}
  void (async()=>{try{
   if(!ready||!user){await savePendingChannelLink(target);if(active)setRetained(true);return;}
   const resolved=await resolveChannelLink(user.id,target);if(!active)return;if(!resolved){setUnavailable(true);return;}
   const pending=await readPendingChannelLink();if(!active)return;
   if(pending&&pending.channelId===target.channelId&&pending.postId===target.postId)await clearPendingChannelLink(pending.id);
   if(!active)return;
   navigation.reset({index:target.postId?2:1,routes:[{name:"Main"},{name:"ChannelDetail",params:{channelId:target.channelId}},...(target.postId?[{name:"ChannelPostDetail" as const,params:{channelId:target.channelId,postId:target.postId}}]:[])]});
  }catch{if(active)setError(true);}})();return()=>{active=false;};
 },[params.channelId,params.postId,ready,user?.id,attempt,navigation]);
 const dismiss=async()=>{try{const pending=await readPendingChannelLink();if(pending&&pending.channelId===target.channelId&&pending.postId===target.postId)await clearPendingChannelLink(pending.id);if(ready)navigation.navigate("Main",{screen:"Community"});else navigation.navigate("Auth",{screen:"Welcome"});}catch{setError(true);}};
 return <SafeAreaView style={{flex:1,backgroundColor:"#F5F0EB",justifyContent:"center",padding:24}}><View style={{padding:22,borderRadius:24,backgroundColor:"#EEE7FF",gap:16}}><Text style={{fontSize:22,fontWeight:"700",color:"#1A1A2E"}}>{t("channelsRepair.channel")}</Text>
 {error?<><Text>{t("chatUi.tryAgain")}</Text><Pressable accessibilityRole="button" onPress={()=>setAttempt(n=>n+1)} style={{minHeight:48}}><Text>{t("common.retry")}</Text></Pressable></>:unavailable?<Text>{t("channelMenu.unavailable")}</Text>:retained?<><Text>{t("channelMenu.signIn")}</Text><Pressable accessibilityRole="button" onPress={()=>navigation.navigate("Auth",{screen:user?"Onboarding":"SignIn"})} style={{minHeight:48}}><Text style={{color:"#6B38D4"}}>{t("channelMenu.signIn")}</Text></Pressable></>:<ActivityIndicator color="#6B38D4"/>}
 <Pressable accessibilityRole="button" onPress={()=>void dismiss()} style={{minHeight:48}}><Text style={{color:"#6B38D4"}}>{t("common.close")}</Text></Pressable></View></SafeAreaView>;
}
