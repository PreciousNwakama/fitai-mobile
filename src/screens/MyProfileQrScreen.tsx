import {useRef} from "react";
import {Alert,Pressable,ScrollView,Share,Text,View,useWindowDimensions} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {ChevronLeft,QrCode,ScanLine,Share2} from "lucide-react-native";
import QRCode from "react-native-qrcode-svg";
import {useNavigation} from "@react-navigation/native";
import type {NativeStackNavigationProp} from "@react-navigation/native-stack";
import {useTranslation} from "react-i18next";
import {useAuth} from "../data/auth";
import {useProfile} from "../data/profile";
import type {RootStackParamList} from "../navigation";
import {ProfileAvatar} from "../components/ProfileAvatar";
import {buildProfileUrl,isValidProfileId} from "../services/ProfileLinkService";
import {chatPalette as c} from "../theme/chatPalette";
import {chatT} from "../utils/chatLocalization";

export function MyProfileQrScreen(){
 const {t}=useTranslation(),{user}=useAuth(),{profile}=useProfile(),{width}=useWindowDimensions();
 const navigation=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
 const owner=user?.id,account=useRef(owner);account.current=owner;
 const sharing=useRef(false);
 const own=profile.id===owner?profile:undefined;
 const url=isValidProfileId(owner)?buildProfileUrl(owner):undefined;
 const name=own?.fullName||user?.user_metadata?.full_name||chatT("member");
 const share=async()=>{
   if(!url||sharing.current||account.current!==owner)return;
   sharing.current=true;
   try{await Share.share({message:url});}
   catch{if(account.current===owner)Alert.alert(t("common.error"),chatT("tryAgain"));}
   finally{sharing.current=false;}
 };
 const button={minWidth:48,minHeight:48,alignItems:"center" as const,justifyContent:"center" as const};
 return <SafeAreaView edges={["top","bottom"]} style={{flex:1,backgroundColor:"#F6F3EB"}}>
   <View style={{flexDirection:"row",alignItems:"center",gap:8,padding:12}}><Pressable accessibilityRole="button" accessibilityLabel={chatT("back")} onPress={()=>navigation.goBack()} style={button}><ChevronLeft color={c.primary}/></Pressable><Text accessibilityRole="header" style={{flex:1,fontSize:24,fontWeight:"700",color:c.text}}>{t("peopleSearch.myQr")}</Text></View>
   <ScrollView contentContainerStyle={{padding:20,paddingBottom:32,alignItems:"center",gap:16}}>
     <ProfileAvatar uri={own?.avatarUrl} name={name} size={80}/>
     <Text style={{fontSize:22,fontWeight:"700",color:c.text,textAlign:"center"}}>{name}</Text>
     {own?.handle?<Text style={{fontSize:16,color:c.muted,textAlign:"center"}}>@{own.handle.replace(/^@/,"")}</Text>:null}
     {url?<View accessible accessibilityLabel={t("peopleSearch.myQr")} style={{padding:20,borderRadius:24,backgroundColor:"#FFFFFF"}}><QRCode value={url} size={Math.max(100,Math.min(240,width-100))} color={c.primary} backgroundColor="#FFFFFF"/></View>:<><QrCode color={c.primary} size={48}/><Text style={{color:c.text}}>{t("profileCleanup.unavailable")}</Text></>}
     <Text style={{color:c.muted,textAlign:"center",fontSize:16}}>{t("profilePolish.scanHelp")}</Text>
     {url?<Pressable accessibilityRole="button" onPress={()=>void share()} style={{...button,flexDirection:"row",gap:10,backgroundColor:c.primarySoft,padding:14,borderRadius:18,alignSelf:"stretch"}}><Share2 size={20} color={c.primary}/><Text style={{color:c.primary,fontWeight:"700",fontSize:16,flexShrink:1}}>{t("community.share")}</Text></Pressable>:null}
     <Pressable accessibilityRole="button" onPress={()=>navigation.navigate("ProfileScanner")} style={{...button,flexDirection:"row",gap:10,padding:14,alignSelf:"stretch"}}><ScanLine color={c.primary} size={20}/><Text style={{color:c.primary,fontWeight:"700",fontSize:16,flexShrink:1}}>{t("peopleSearch.scanQr")}</Text></Pressable>
   </ScrollView>
 </SafeAreaView>;
}
