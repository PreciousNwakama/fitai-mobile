import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useTranslation } from "react-i18next";
import { ChatModal } from "./ChatModal";
import { useAuth } from "../../data/auth";
import { useGroupPersonalSettings } from "../../data/useGroupPersonalSettings";
import { clearThreadForUser } from "../../services/MessagingService";
import { groupBackgroundColors, saveGroupBackground, saveGroupPersonalSettings, type GroupBackground, type GroupPersonalSettings } from "../../services/GroupPersonalService";
import { chatT } from "../../utils/chatLocalization";
import { chatPalette as c } from "../../theme/chatPalette";

export function GroupPersonalControls({threadId,onChanged,onSearch}:{threadId:string;onChanged:()=>void;onSearch:()=>void}){
  useTranslation();const {user}=useAuth();const {settings,background,error,refresh}=useGroupPersonalSettings(threadId);
  const [editor,setEditor]=useState<"alias"|"background"|null>(null),[alias,setAlias]=useState(""),[busy,setBusy]=useState(false);
  const lock=useRef(false),scope=JSON.stringify([user?.id,threadId]),currentScope=useRef(scope);currentScope.current=scope;
  const mutation=useRef(0);useEffect(()=>{++mutation.current;lock.current=false;setBusy(false);setEditor(null);setAlias("");},[scope]);
  const mounted=useRef(true);useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const run=async(task:()=>Promise<unknown>,close=false)=>{if(lock.current||!mounted.current||currentScope.current!==scope)return;lock.current=true;setBusy(true);const owner=scope,request=++mutation.current;
    try{await task();if(mounted.current&&currentScope.current===owner){refresh();onChanged();if(close)setEditor(null);}}
    catch{if(mounted.current&&currentScope.current===owner)Alert.alert(chatT("updateFailed"),chatT("tryAgain"));}
    finally{if(request===mutation.current){lock.current=false;if(mounted.current&&currentScope.current===owner)setBusy(false);}}
  };
  const save=(patch:Partial<GroupPersonalSettings>)=>{if(user?.id)void run(()=>saveGroupPersonalSettings(threadId,user.id,patch));};
  const choosePhoto=async()=>{
    if(!user?.id||lock.current)return;
    const permission=await ImagePicker.requestMediaLibraryPermissionsAsync();
    if(!permission.granted){Alert.alert(chatT("permission"),chatT("libraryPermissionBody"));return;}
    const selected=await ImagePicker.launchImageLibraryAsync({mediaTypes:["images"],allowsEditing:true,quality:.85});
    if(!selected.canceled&&selected.assets[0]?.uri)void run(()=>saveGroupBackground(user.id,threadId,"default",selected.assets[0].uri),true);
  };
  const row=(label:string,action:()=>void,value?:string)=><Pressable accessibilityRole="button" disabled={busy||!settings} accessibilityState={{disabled:busy||!settings}} onPress={action} style={s.row}><Text style={s.label}>{label}</Text>{value?<Text numberOfLines={1} style={s.value}>{value}</Text>:null}<Text style={s.chevron}>›</Text></Pressable>;
  const toggle=(label:string,key:"muted"|"pinned"|"showNicknames")=><View style={s.row}><Text style={s.label}>{label}</Text><Switch accessibilityLabel={label} disabled={busy||!settings} value={settings?.[key]??(key==="showNicknames")} onValueChange={value=>save({[key]:value})} trackColor={{true:c.primary,false:c.line}}/></View>;
  return <View style={s.controls}>
    {!settings&&!error?<ActivityIndicator color={c.primary} accessibilityLabel={chatT("loading")}/>:null}
    {error?<Pressable accessibilityRole="button" onPress={refresh} style={s.row}><Text style={s.label}>{chatT("statusLoadFailed")}</Text><Text style={s.link}>{chatT("retry")}</Text></Pressable>:null}
    {row(chatT("groupHistorySearch"),onSearch)}
    {toggle(chatT("muteNotifications"),"muted")}{toggle(chatT("groupPinTop"),"pinned")}
    {row(chatT("groupMyAlias"),()=>{setAlias(settings?.alias??"");setEditor("alias");},settings?.alias??chatT("groupAliasDefault"))}
    {toggle(chatT("groupShowNicknames"),"showNicknames")}
    {row(chatT("groupBackground"),()=>setEditor("background"))}
    {row(chatT("clearHistory"),()=>Alert.alert(chatT("clearConfirm"),chatT("clearConfirmBody"),[{text:chatT("cancel"),style:"cancel"},{text:chatT("clear"),style:"destructive",onPress:()=>{if(user?.id)void run(()=>clearThreadForUser(threadId,user.id));}}]))}
    {busy?<ActivityIndicator color={c.primary}/>:null}
    <ChatModal title={chatT(editor==="alias"?"groupMyAlias":"groupBackground")} visible={Boolean(editor)} transparent animationType="fade" onRequestClose={()=>{if(!busy)setEditor(null);}}>
      <View style={s.modal}><Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={()=>{if(!busy)setEditor(null);}}/><ScrollView keyboardShouldPersistTaps="handled" style={s.sheet} contentContainerStyle={s.sheetContent}>
        {editor==="alias"?<><Text style={s.help}>{chatT("groupAliasHelp")}</Text><TextInput accessibilityLabel={chatT("groupMyAlias")} editable={!busy} maxLength={50} value={alias} onChangeText={setAlias} style={s.input}/><Pressable accessibilityRole="button" disabled={busy} accessibilityState={{disabled:busy,busy}} onPress={()=>{if(user?.id)void run(()=>saveGroupPersonalSettings(threadId,user.id,{alias}),true);}} style={s.button}><Text style={s.buttonText}>{chatT("groupSave")}</Text></Pressable></>:<>
          <Text style={s.help}>{chatT("groupBackgroundHelp")}</Text>
          {background.uri?<Image source={{uri:background.uri}} resizeMode="cover" style={s.preview}/>:null}
          {(["default","lavender","mint"] as GroupBackground["theme"][]).map(theme=><Pressable key={theme} accessibilityRole="button" accessibilityState={{selected:!background.uri&&background.theme===theme,disabled:busy}} disabled={busy} onPress={()=>{if(user?.id)void run(()=>saveGroupBackground(user.id,threadId,theme),true);}} style={[s.row,{backgroundColor:groupBackgroundColors[theme]}]}><Text style={s.label}>{chatT(theme==="default"?"groupThemeDefault":theme==="lavender"?"groupThemeLavender":"groupThemeMint")}</Text>{!background.uri&&background.theme===theme?<Text style={s.link}>✓</Text>:null}</Pressable>)}
          <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void choosePhoto()} style={s.row}><Text style={s.link}>{chatT("groupChooseBackgroundPhoto")}</Text></Pressable>
          <Pressable accessibilityRole="button" disabled={busy} onPress={()=>{if(user?.id)void run(()=>saveGroupBackground(user.id,threadId,"default"),true);}} style={s.row}><Text style={s.link}>{chatT("groupResetBackground")}</Text></Pressable>
        </>}{busy?<ActivityIndicator color={c.primary}/>:null}
      </ScrollView></View>
    </ChatModal>
  </View>;
}
const s=StyleSheet.create({controls:{marginTop:12,borderTopWidth:1,borderTopColor:c.line},row:{minHeight:56,flexDirection:"row",alignItems:"center",gap:8,paddingHorizontal:12,paddingVertical:12,borderBottomWidth:1,borderBottomColor:c.line},label:{flex:1,color:c.text,fontSize:14,lineHeight:20},value:{maxWidth:"40%",color:c.muted,fontSize:13},chevron:{color:c.muted,fontSize:22},link:{color:c.primary,fontSize:13,fontWeight:"600"},modal:{flex:1,backgroundColor:"rgba(0,0,0,.3)",justifyContent:"center",padding:16},sheet:{flexGrow:0,maxHeight:"90%",backgroundColor:c.surface,borderRadius:20},sheetContent:{padding:16,gap:12},help:{color:c.muted,fontSize:13,lineHeight:20},input:{minHeight:48,borderWidth:1,borderColor:c.line,borderRadius:12,padding:12,color:c.text},button:{minHeight:48,backgroundColor:c.primary,alignItems:"center",justifyContent:"center",borderRadius:12},buttonText:{color:"white",fontWeight:"700"},preview:{width:"100%",height:150,borderRadius:12}});
