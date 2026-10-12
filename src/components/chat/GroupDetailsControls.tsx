import {useEffect,useRef,useState,type ReactNode} from "react";
import {ActivityIndicator,Alert,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import {useNavigation} from "@react-navigation/native";
import type {NativeStackNavigationProp} from "@react-navigation/native-stack";
import type {RootStackParamList} from "../../navigation";
import {useTranslation} from "react-i18next";
import {useAuth} from "../../data/auth";
import {useGroupManagement} from "../../data/useGroupManagement";
import {manageGroup,updateGroupDetails} from "../../services/GroupManagementService";
import {ChatModal} from "./ChatModal";
import {GroupReportControl} from "./GroupReportControl";
import {chatT} from "../../utils/chatLocalization";
import {chatPalette as c} from "../../theme/chatPalette";
export function GroupDetailsControls({threadId,onChanged,children}:{threadId:string;onChanged:()=>void;children?:ReactNode}){
 useTranslation();const {user}=useAuth(),navigation=useNavigation<NativeStackNavigationProp<RootStackParamList>>();const {data,error,refresh}=useGroupManagement(threadId);
 const [editor,setEditor]=useState<"title"|"notice"|null>(null),[text,setText]=useState(""),[busy,setBusy]=useState(false);const locked=useRef(false),mounted=useRef(true),scope=`${user?.id}:${threadId}`,current=useRef(scope);current.current=scope;
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{setEditor(null);setText("");},[scope]);
 const manager=data?.role==="owner"||data?.role==="admin";
 const save=async()=>{if(!user||!editor||locked.current)return;locked.current=true;setBusy(true);const owner=scope;
  try{await updateGroupDetails(threadId,user.id,editor==="title"?{title:text}:{notice:text});if(mounted.current&&current.current===owner){setEditor(null);refresh();onChanged();}}
  catch{if(mounted.current&&current.current===owner)Alert.alert(chatT("updateFailed"),chatT("groupManagementError"));}
  finally{locked.current=false;if(mounted.current&&current.current===owner)setBusy(false);}
 };
 const leave=()=>{if(!data||!user)return;if(data.role==="owner"){Alert.alert(chatT("groupLeave"),chatT("groupOwnerLeave"),[{text:chatT("cancel"),style:"cancel"},{text:chatT("groupManage"),onPress:()=>navigation.navigate("GroupManagement",{threadId})}]);return;}
  Alert.alert(chatT("groupLeave"),chatT("groupLeaveConfirm"),[{text:chatT("cancel"),style:"cancel"},{text:chatT("groupLeave"),style:"destructive",onPress:()=>{if(locked.current)return;locked.current=true;setBusy(true);void manageGroup(threadId,user.id,"leave").then(()=>{if(mounted.current){Alert.alert(chatT("groupLeave"),chatT("groupDraftDiscarded"));navigation.popTo("DirectMessages");}}).catch(()=>Alert.alert(chatT("updateFailed"),chatT("groupManagementError"))).finally(()=>{locked.current=false;if(mounted.current)setBusy(false);});}}]);
 };
 return <View>{error?<Pressable onPress={refresh} style={s.row}><Text style={s.label}>{chatT("statusLoadFailed")}</Text><Text style={s.link}>{chatT("retry")}</Text></Pressable>:null}
  {data?<><Pressable accessibilityRole="button" disabled={!manager||busy} onPress={()=>{setText(data.title);setEditor("title");}} style={s.row}><Text style={s.label}>{chatT("groupName")}</Text><Text style={s.value} numberOfLines={2}>{data.title}</Text></Pressable>
  <Pressable accessibilityRole="button" disabled={busy} onPress={()=>{setText(data.notice);setEditor("notice");}} style={s.row}><View style={{flex:1}}><Text style={s.label}>{chatT("groupNotice")}</Text><Text style={s.help} numberOfLines={3}>{data.notice||chatT("groupNoNotice")}</Text></View></Pressable>
  <Pressable accessibilityRole="button" onPress={()=>navigation.navigate("GroupQr",{threadId})} style={s.row}><Text style={s.link}>{chatT("groupQr")}</Text></Pressable>
  {manager?<Pressable accessibilityRole="button" onPress={()=>navigation.navigate("GroupManagement",{threadId})} style={s.row}><Text style={s.link}>{chatT("groupManage")}</Text></Pressable>:null}
  {children}
  <GroupReportControl threadId={threadId}/>
  <Pressable accessibilityRole="button" disabled={busy} onPress={leave} style={s.row}><Text style={s.danger}>{chatT("groupLeave")}</Text></Pressable></>:null}
  <ChatModal title={chatT(editor==="title"?"groupName":"groupNotice")} visible={Boolean(editor)} transparent animationType="fade" onRequestClose={()=>{if(!busy)setEditor(null);}}><View style={s.modal}><Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={()=>{if(!busy)setEditor(null);}}/><ScrollView keyboardShouldPersistTaps="handled" style={s.sheet} contentContainerStyle={{padding:16,gap:12}}>{manager?<><TextInput accessibilityLabel={chatT(editor==="title"?"groupName":"groupNotice")} multiline={editor==="notice"} maxLength={editor==="title"?100:4000} value={text} onChangeText={setText} editable={!busy} style={[s.input,editor==="notice"&&{minHeight:140}]}/><Pressable accessibilityRole="button" disabled={busy||editor==="title"&&!text.trim()} onPress={()=>void save()} style={s.button}><Text style={{color:"white"}}>{chatT(editor==="notice"?"groupPublishNotice":"groupSave")}</Text></Pressable></>:<Text style={s.label}>{text||chatT("groupNoNotice")}</Text>}{busy?<ActivityIndicator color={c.primary}/>:null}</ScrollView></View></ChatModal>
 </View>;
}
const s=StyleSheet.create({row:{minHeight:56,padding:12,borderBottomWidth:1,borderBottomColor:c.line,flexDirection:"row",gap:12,alignItems:"center"},label:{color:c.text,fontSize:14,lineHeight:21},value:{flex:1,textAlign:"right",color:c.muted,fontSize:13},help:{color:c.muted,fontSize:13,lineHeight:20,marginTop:6},link:{color:c.primary,fontSize:14,fontWeight:"600"},danger:{color:"#B43C50",fontSize:14},modal:{flex:1,padding:20,justifyContent:"center",backgroundColor:"rgba(0,0,0,.3)"},sheet:{maxHeight:"90%",flexGrow:0,borderRadius:18,backgroundColor:c.surface},input:{padding:12,borderWidth:1,borderColor:c.line,borderRadius:12,color:c.text,minHeight:48,maxHeight:300,textAlignVertical:"top"},button:{backgroundColor:c.primary,minHeight:48,borderRadius:12,alignItems:"center",justifyContent:"center"}});
