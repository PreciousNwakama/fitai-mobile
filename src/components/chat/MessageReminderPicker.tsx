import DateTimePicker,{DateTimePickerAndroid} from "@react-native-community/datetimepicker";
import {useEffect,useRef,useState} from "react";
import {Alert,Platform,Pressable,ScrollView,Text,View} from "react-native";
import {useTranslation} from "react-i18next";
import {ChatModal} from "./ChatModal";
import {chatLocale,chatT} from "../../utils/chatLocalization";
import {mergeReminderDate} from "../../data/messageReminders";

export function MessageReminderPicker({visible,value,busy,onChange,onClose,onSet}:{visible:boolean;value:Date;busy:boolean;onChange(date:Date):void;onClose():void;onSet():void}) {
  useTranslation();
  const openMode=useRef<"date"|"time"|undefined>(undefined);
  const [iosMode,setIosMode]=useState<"date"|"time">();
  const latest=useRef({value,onChange});latest.current={value,onChange};
  const dismiss=()=>{const mode=openMode.current;openMode.current=undefined;if(mode&&Platform.OS==="android")void DateTimePickerAndroid.dismiss(mode).catch(()=>undefined);setIosMode(undefined);};
  useEffect(()=>{if(!visible)dismiss();},[visible]);
  useEffect(()=>()=>{const mode=openMode.current;if(mode&&Platform.OS==="android")void DateTimePickerAndroid.dismiss(mode).catch(()=>undefined);},[]);
  function open(mode:"date"|"time"){
    if(busy||openMode.current)return;
    if(Platform.OS!=="android"){setIosMode(mode);return;}
    openMode.current=mode;
    try{DateTimePickerAndroid.open({mode,value:latest.current.value,minimumDate:mode==="date"?new Date():undefined,onChange:(event,date)=>{
      if(openMode.current!==mode)return;
      openMode.current=undefined;
      if(event.type==="set"&&date)latest.current.onChange(mergeReminderDate(mode,latest.current.value,date));
    }});}catch{openMode.current=undefined;Alert.alert(chatT("setReminder"),chatT("reminderSaveError"));}
  }
  const close=()=>{if(busy)return;dismiss();onClose();};
  const button={minHeight:48,paddingHorizontal:16,paddingVertical:12,borderRadius:14,backgroundColor:"#F1EDFF"};
  const quick=[{key:"hourLater" as const,ms:3600000},{key:"dayLater" as const,ms:86400000},{key:"weekLater" as const,ms:604800000},{key:"monthLater" as const,ms:2592000000}];
  return <ChatModal title={chatT("setReminder")} visible={visible} transparent animationType="slide" onRequestClose={close}>
    <View style={{flex:1,justifyContent:"flex-end",backgroundColor:"rgba(5,8,18,.3)"}}><Pressable accessible={false} style={{position:"absolute",top:0,right:0,bottom:0,left:0}} onPress={close}/><ScrollView keyboardShouldPersistTaps="handled" style={{maxHeight:"80%",backgroundColor:"#FFFDF9",borderTopLeftRadius:24,borderTopRightRadius:24}} contentContainerStyle={{padding:20,gap:12,paddingBottom:32}}>
      <Text accessibilityRole="header" style={{fontSize:20,fontWeight:"700"}}>{chatT("setReminderTime")}</Text>
      <View style={{flexDirection:"row",gap:12}}>{(["date","time"] as const).map(mode=><Pressable key={mode} accessibilityRole="button" accessibilityLabel={chatT(mode==="date"?"reminderDate":"reminderTime")} accessibilityState={{disabled:busy}} disabled={busy} onPress={()=>open(mode)} style={[button,{flex:1}]}><Text>{chatT(mode==="date"?"reminderDate":"reminderTime")}</Text><Text>{mode==="date"?value.toLocaleDateString(chatLocale()):value.toLocaleTimeString(chatLocale(),{hour:"numeric",minute:"2-digit"})}</Text></Pressable>)}</View>
      {Platform.OS!=="android"&&iosMode?<DateTimePicker locale={chatLocale()} value={value} mode={iosMode} display="spinner" minimumDate={iosMode==="date"?new Date():undefined} onChange={(event,date)=>{if(event.type==="set"&&date)onChange(mergeReminderDate(iosMode,value,date));}}/>:null}
      <ScrollView horizontal contentContainerStyle={{gap:10}}>{quick.map(item=><Pressable accessibilityRole="button" key={item.key} disabled={busy} onPress={()=>{dismiss();onChange(new Date(Date.now()+item.ms));}} style={button}><Text>{chatT(item.key)}</Text></Pressable>)}</ScrollView>
      <Text accessibilityLiveRegion="polite">{value.toLocaleString(chatLocale(),{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}</Text>
      <View style={{flexDirection:"row",gap:12}}><Pressable accessibilityRole="button" accessibilityState={{disabled:busy}} disabled={busy} onPress={close} style={[button,{flex:1}]}><Text>{chatT("cancel")}</Text></Pressable><Pressable accessibilityRole="button" accessibilityState={{disabled:busy,busy}} disabled={busy} onPress={()=>{dismiss();onSet();}} style={[button,{flex:1,backgroundColor:"#6D35DB"}]}><Text style={{color:"#fff"}}>{chatT(busy?"savingReminder":"set")}</Text></Pressable></View>
    </ScrollView></View>
  </ChatModal>;
}
