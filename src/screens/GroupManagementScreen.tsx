import {supabase} from "../lib/supabase";
import {useCallback,useEffect,useRef,useState} from "react";
import {useFocusEffect,useNavigation,useRoute,type RouteProp} from "@react-navigation/native";
import type {NativeStackNavigationProp} from "@react-navigation/native-stack";
import {ActivityIndicator,Alert,FlatList,Image,Pressable,StyleSheet,Switch,Text,TextInput,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {ChevronLeft} from "lucide-react-native";
import {useTranslation} from "react-i18next";
import {useAuth} from "../data/auth";
import {useGroupManagement} from "../data/useGroupManagement";
import {loadChatGroupMemberPage,type ChatGroupMember} from "../services/ChatCreationService";
import {loadGroupRequests,manageGroup,type GroupOperation,type GroupRequest} from "../services/GroupManagementService";
import type {RootStackParamList} from "../navigation";
import {groupMemberName} from "./GroupInfoScreen";
import {chatT} from "../utils/chatLocalization";
import {getFruitEmoji} from "../utils/avatar";
import {chatPalette as c} from "../theme/chatPalette";
export function GroupManagementScreen(){
 useTranslation();const {user}=useAuth(),navigation=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),{params}=useRoute<RouteProp<RootStackParamList,"GroupManagement">>();const {data,error,refresh}=useGroupManagement(params.threadId);
 const [members,setMembers]=useState<ChatGroupMember[]>([]),[requests,setRequests]=useState<GroupRequest[]>([]),[query,setQuery]=useState(""),[attempt,setAttempt]=useState(0),[loading,setLoading]=useState(true),[failed,setFailed]=useState(false),[busy,setBusy]=useState(false);
 const scope=`${user?.id}:${params.threadId}`,current=useRef(scope);current.current=scope;const active=useRef(true),lock=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const reload=useCallback(()=>{setAttempt(n=>n+1);refresh();},[params.threadId,user?.id]);useFocusEffect(useCallback(()=>{setAttempt(n=>n+1);},[scope]));
 useEffect(()=>{let live=true;setMembers([]);setRequests([]);setFailed(false);setLoading(true);if(!data||data.role==="member"){setLoading(false);return;}
  void(async()=>{try{let offset:number|null=0;const all:ChatGroupMember[]=[];while(offset!==null&&live){const page=await loadChatGroupMemberPage(params.threadId,"",offset,100);all.push(...page.members);offset=page.nextOffset;}const pending=await loadGroupRequests(params.threadId);if(live){setMembers([...new Map(all.map(m=>[m.id,m])).values()]);setRequests(pending);}}
  catch{if(live)setFailed(true);}finally{if(live)setLoading(false);}})();return()=>{live=false;};
 },[attempt,scope,data?.role,data?.total]);
 useEffect(()=>{if(!user)return;const channel=supabase?.channel(`group-requests:${user.id}:${params.threadId}`).on("postgres_changes",{event:"*",schema:"public",table:"group_join_requests",filter:`thread_id=eq.${params.threadId}`},()=>setAttempt(n=>n+1)).subscribe();return()=>{if(channel)void supabase?.removeChannel(channel);};},[scope]);
 const run=async(operation:GroupOperation,options:{memberId?:string;enabled?:boolean;requestId?:string}={})=>{if(!user||lock.current)return;lock.current=true;setBusy(true);const owner=scope;
  try{await manageGroup(params.threadId,user.id,operation,options);if(active.current&&current.current===owner){if(operation==="disband"){Alert.alert(chatT("groupDisband"),chatT("groupDraftDiscarded"));navigation.popTo("DirectMessages");}else{reload();if(operation==="reset_qr")Alert.alert(chatT("groupResetQr"),chatT("groupQrResetDone"));}}}
  catch(error){if(active.current&&current.current===owner)Alert.alert(chatT("updateFailed"),chatT((error as {code?:string}).code==="54000"?"groupFull":"groupManagementError"));}
  finally{lock.current=false;if(active.current&&current.current===owner)setBusy(false);}
 };
 const confirm=(label:string,operation:GroupOperation,options:{memberId?:string;enabled?:boolean;requestId?:string}={})=>Alert.alert(label,chatT(operation==="disband"?"groupDisbandConfirm":operation==="reset_qr"?"groupResetQrConfirm":"groupActionConfirm"),[{text:chatT("cancel"),style:"cancel"},{text:label,style:operation==="remove"||operation==="disband"?"destructive":"default",onPress:()=>void run(operation,options)}]);
 const button=(label:string,action:()=>void,danger=false)=><Pressable accessibilityRole="button" disabled={busy} onPress={action} style={s.action}><Text style={[s.link,danger&&{color:"#B43C50"}]}>{label}</Text></Pressable>;
 return <SafeAreaView style={s.root}><View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel={chatT("backToChats")} onPress={()=>navigation.goBack()} style={s.action}><ChevronLeft color={c.text}/></Pressable><Text style={s.title}>{chatT("groupManage")}</Text></View>
  {error||failed?<View style={s.row}><Text style={s.help}>{chatT("statusLoadFailed")}</Text>{button(chatT("retry"),reload)}</View>:null}
  {data?.role==="member"?<Text style={s.help}>{chatT("groupManagerOnly")}</Text>:<FlatList data={members.filter(m=>`${groupMemberName(m)} ${m.handle??""}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()))} keyExtractor={m=>m.id} contentContainerStyle={{paddingBottom:24}}
  ListHeaderComponent={<>{data?<><View style={s.row}><View style={{flex:1}}><Text style={s.label}>{chatT("groupInviteApproval")}</Text><Text style={s.help}>{chatT("groupApprovalHelp")}</Text></View><Switch accessibilityLabel={chatT("groupInviteApproval")} disabled={busy} value={data.approvalRequired} onValueChange={enabled=>void run("approval",{enabled})}/></View>
   {button(chatT("groupResetQr"),()=>confirm(chatT("groupResetQr"),"reset_qr"))}<Text style={s.section}>{chatT("groupPendingRequests")}</Text>{requests.length?requests.map(r=><View style={s.row} key={r.id}><Text style={[s.label,{flex:1}]}>{r.name}</Text>{button(chatT("groupApprove"),()=>void run("approve",{requestId:r.id}))}{button(chatT("groupReject"),()=>confirm(chatT("groupReject"),"reject",{requestId:r.id}))}</View>):<Text style={s.help}>{chatT("groupNoRequests")}</Text>}
   <Text style={s.section}>{chatT("groupMembers")}</Text><TextInput accessibilityLabel={chatT("searchGroupMembers")} placeholder={chatT("searchGroupMembers")} value={query} onChangeText={setQuery} style={s.input}/></>:null}{loading||busy?<ActivityIndicator color={c.primary}/>:null}</>}
  renderItem={({item})=><View style={s.member}><View style={s.identity}>{item.avatarUrl?<Image source={{uri:item.avatarUrl}} style={s.avatar}/>:<View style={[s.avatar,{backgroundColor:c.primarySoft,alignItems:"center",justifyContent:"center"}]}><Text style={{fontSize:24}}>{getFruitEmoji(groupMemberName(item))}</Text></View>}<View style={{flex:1}}><Text style={s.label}>{groupMemberName(item)}</Text><Text style={s.help}>{chatT(item.role==="owner"?"groupOwner":item.role==="admin"?"groupAdmins":"member")}</Text></View></View>{item.id!==user?.id&&item.role!=="owner"&&(item.role==="member"||data?.role==="owner")?<View style={s.actions}>{button(chatT("groupRemoveMember"),()=>confirm(chatT("groupRemoveMember"),"remove",{memberId:item.id}),true)}{data?.role==="owner"?<>{button(chatT(item.role==="admin"?"groupRemoveAdmin":"groupMakeAdmin"),()=>confirm(chatT(item.role==="admin"?"groupRemoveAdmin":"groupMakeAdmin"),"admin",{memberId:item.id,enabled:item.role!=="admin"}))}{button(chatT("groupTransferOwner"),()=>confirm(chatT("groupTransferOwner"),"transfer",{memberId:item.id}))}</>:null}</View>:null}</View>}
  ListFooterComponent={data?.role==="owner"?button(chatT("groupDisband"),()=>confirm(chatT("groupDisband"),"disband"),true):null}/>}</SafeAreaView>;
}
const s=StyleSheet.create({root:{flex:1,backgroundColor:c.background},header:{flexDirection:"row",alignItems:"center",padding:8,backgroundColor:c.surface},title:{flex:1,fontSize:18,fontWeight:"700",color:c.text},row:{padding:12,flexDirection:"row",gap:8,alignItems:"center",borderBottomWidth:1,borderBottomColor:c.line},section:{padding:12,color:c.text,fontWeight:"700",fontSize:16},label:{color:c.text,fontSize:14,lineHeight:21},help:{color:c.muted,fontSize:12,lineHeight:18,padding:4},link:{color:c.primary,fontSize:13,fontWeight:"600"},action:{minHeight:48,minWidth:48,paddingHorizontal:12,alignItems:"center",justifyContent:"center"},input:{margin:12,borderWidth:1,borderColor:c.line,borderRadius:12,padding:12,color:c.text},member:{padding:12,borderBottomWidth:1,borderBottomColor:c.line},identity:{flexDirection:"row",gap:10,alignItems:"center"},avatar:{width:44,height:44,borderRadius:10},actions:{flexDirection:"row",flexWrap:"wrap",marginTop:4}});
