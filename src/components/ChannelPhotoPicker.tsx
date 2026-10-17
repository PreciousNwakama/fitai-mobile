import * as ImagePicker from "expo-image-picker";
import {useEffect,useRef,useState} from "react";
import {ActivityIndicator,Alert,Pressable,Text,View} from "react-native";
import {useTranslation} from "react-i18next";
import {retainChannelProfilePhoto,type ChannelPhotoSelection} from "../services/ChannelPhotoService";
import {ChannelAvatar} from "./ChannelAvatar";
export function ChannelPhotoPicker({account,value,existing,disabled,onChange,onBusyChange}:{account:string;value?:ChannelPhotoSelection|null;existing?:string;disabled?:boolean;onChange:(photo:ChannelPhotoSelection|null)=>void;onBusyChange?:(busy:boolean)=>void}){
 const {t}=useTranslation();const active=useRef(true),lock=useRef(false);const [busy,setBusy]=useState(false);
 useEffect(()=>{active.current=true;onBusyChange?.(false);return()=>{active.current=false;};},[]);
 const pick=async()=>{
  if(disabled||lock.current)return;lock.current=true;setBusy(true);onBusyChange?.(true);
  try{
   const permission=await ImagePicker.requestMediaLibraryPermissionsAsync();
   if(!active.current)return;
   if(!permission.granted){Alert.alert(t("common.error"),t("chatUi.libraryPermissionBody"));return;}
   const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:["images"],allowsEditing:true,aspect:[1,1],quality:.85});
   if(!active.current||result.canceled||!result.assets[0])return;
   const asset=result.assets[0],photo=await retainChannelProfilePhoto(account,asset.uri,asset.mimeType??"image/jpeg");
   if(active.current)onChange(photo);
  }catch{if(active.current)Alert.alert(t("common.error"),t("channelManagement.saveFailed"));}
  finally{lock.current=false;if(active.current){setBusy(false);onBusyChange?.(false);}}
 };
 const uri=value===null?undefined:value?.uri??existing;
 return <View style={{gap:10,marginBottom:18}}><Text style={{color:"#1A1A2E",fontWeight:"700"}}>{t("chatUi.photo")}</Text><ChannelAvatar uri={uri} size={84}/><Text style={{color:"#494454"}}>{t("channelPhoto.help")}</Text>{busy?<ActivityIndicator color="#6B38D4"/>:null}<View style={{flexDirection:"row",flexWrap:"wrap",gap:12}}><Pressable accessibilityRole="button" disabled={disabled||busy} onPress={()=>void pick()} style={{minHeight:48,justifyContent:"center",paddingHorizontal:12,backgroundColor:"#EEE7FF",borderRadius:14}}><Text style={{color:"#6B38D4"}}>{t("profile.changePhoto")}</Text></Pressable>{uri?<Pressable accessibilityRole="button" accessibilityLabel={`${t("common.clear")} ${t("chatUi.photo")}`} disabled={disabled||busy} onPress={()=>onChange(null)} style={{minHeight:48,justifyContent:"center",paddingHorizontal:12}}><Text style={{color:"#6B38D4"}}>{t("common.clear")}</Text></Pressable>:null}</View></View>;
}
