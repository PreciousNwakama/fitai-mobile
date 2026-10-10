import {useGroupManagement} from "../data/useGroupManagement";
import DateTimePicker,{DateTimePickerAndroid} from "@react-native-community/datetimepicker";
import { useFocusEffect,useNavigation,useRoute,type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ChevronLeft,File,Search } from "lucide-react-native";
import { useCallback,useEffect,useMemo,useRef,useState } from "react";
import { ActivityIndicator,AppState,FlatList,Image,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { ChatModal } from "../components/chat/ChatModal";
import { useAuth } from "../data/auth";
import { supabase } from "../lib/supabase";
import { useGroupConversation } from "../data/useGroupConversation";
import type { RootStackParamList } from "../navigation";
import { loadChatGroupMemberPage,type ChatGroupMember } from "../services/ChatCreationService";
import { searchGroupHistory,type GroupHistoryFilter,type GroupHistoryMessage } from "../services/GroupPersonalService";
import { chatT,chatDate,chatTime,chatLocale } from "../utils/chatLocalization";
import { groupMemberName } from "./GroupInfoScreen";
import { chatPalette as c } from "../theme/chatPalette";

export function groupHistoryDateRange(from?:Date,until?:Date){
  const start=from?new Date(from.getFullYear(),from.getMonth(),from.getDate()):undefined;
  const end=until?new Date(until.getFullYear(),until.getMonth(),until.getDate()+1):undefined;
  return{from:start?.toISOString(),until:end?.toISOString(),invalid:Boolean(start&&end&&start>=end)};
}
export function useGroupHistoryPages(threadId:string,filter:GroupHistoryFilter,invalid=false){
  const {user}=useAuth();const scope=JSON.stringify([user?.id,threadId,filter,invalid]);
  const [result,setResult]=useState<{scope:string;rows:GroupHistoryMessage[];hasMore:boolean;loading:boolean;error:boolean}>({scope:"",rows:[],hasMore:false,loading:true,error:false});
  const next=useRef<()=>void>(()=>undefined),retry=useRef<()=>void>(()=>undefined),refresh=useRef<()=>void>(()=>undefined);
  useEffect(()=>{
    let active=true,busy=false,rows:GroupHistoryMessage[]=[],hasMore=true,revision=0,again=false,failedReset=true;
    const load=async(reset:boolean)=>{
      if(!active||busy||!reset&&!hasMore||invalid||!user?.id)return;
      const request=revision,retainCount=rows.length;busy=true;setResult({scope,rows,hasMore,loading:true,error:false});
      try{const last=rows.at(-1);let page=await searchGroupHistory(threadId,filter,reset?undefined:last?{id:last.id,createdAt:last.createdAt}:undefined);
        while(reset&&page.hasMore&&page.messages.length<retainCount&&active&&request===revision){const cursor=page.messages.at(-1)!;const more=await searchGroupHistory(threadId,filter,{id:cursor.id,createdAt:cursor.createdAt},Math.min(40,retainCount-page.messages.length));page={messages:[...page.messages,...more.messages],hasMore:more.hasMore};}
        if(!active||request!==revision)return;rows=[...new Map((reset?page.messages:[...rows,...page.messages]).map(row=>[row.id,row])).values()];hasMore=page.hasMore;
        setResult({scope,rows,hasMore,loading:false,error:false});
      }catch(error){if(active&&request===revision){failedReset=reset;if(error&&typeof error==="object"&&"code" in error&&["42501","PGRST301"].includes(String(error.code)))rows=[];setResult({scope,rows,hasMore,loading:false,error:true});}}
      finally{busy=false;if(again&&active){again=false;void load(true);}}
    };
    next.current=()=>{void load(false);};retry.current=()=>{void load(failedReset||!rows.length);};
    const refetch=(conceal=false)=>{if(!active)return;++revision;if(conceal){rows=[];setResult({scope,rows,hasMore,loading:true,error:false});}if(busy)again=true;else void load(true);};
    refresh.current=()=>refetch();
    const timer=setTimeout(()=>{void load(true);},filter.term?250:0);
    const foreground=AppState.addEventListener("change",state=>{if(state==="active")refetch();});
    const interval=setInterval(()=>{if(AppState.currentState==="active"&&!busy)refetch();},30000);
    const channel=user?.id?supabase?.channel(`group-history:${user.id}:${threadId}`)
      .on("postgres_changes",{event:"*",schema:"public",table:"messages",filter:`thread_id=eq.${threadId}`},()=>refetch(true))
      .on("postgres_changes",{event:"*",schema:"public",table:"chat_message_hidden",filter:`user_id=eq.${user.id}`},()=>refetch(true))
      .on("postgres_changes",{event:"*",schema:"public",table:"message_thread_user_state",filter:`user_id=eq.${user.id}`},()=>refetch(true))
      .on("postgres_changes",{event:"*",schema:"public",table:"message_thread_members",filter:`thread_id=eq.${threadId}`},()=>refetch(true)):undefined;
    channel?.subscribe();
    return()=>{active=false;clearTimeout(timer);clearInterval(interval);foreground.remove();if(channel)void supabase?.removeChannel(channel);next.current=()=>undefined;retry.current=()=>undefined;refresh.current=()=>undefined;};
  },[scope,threadId,user?.id]);
  useFocusEffect(useCallback(()=>{refresh.current();},[threadId,user?.id]));
  return{...(result.scope===scope?result:{rows:[],hasMore:false,loading:!invalid,error:false}),more:()=>next.current(),retry:()=>retry.current()};
}

export function GroupHistoryScreen(){
  const navigation=useNavigation<NativeStackNavigationProp<RootStackParamList>>();const {params}=useRoute<RouteProp<RootStackParamList,"GroupHistory">>();useTranslation();const {user}=useAuth();
  useGroupManagement(params.threadId);
  const [term,setTerm]=useState(""),[mediaOnly,setMediaOnly]=useState(false),[sender,setSender]=useState<ChatGroupMember>(),[from,setFrom]=useState<Date>(),[until,setUntil]=useState<Date>();
  const [senderOpen,setSenderOpen]=useState(false),[senderQuery,setSenderQuery]=useState(""),[members,setMembers]=useState<ChatGroupMember[]>([]),[membersError,setMembersError]=useState(false),[memberAttempt,setMemberAttempt]=useState(0),[membersLoading,setMembersLoading]=useState(false);
  const [picker,setPicker]=useState<"from"|"until"|null>(null),pickerRef=useRef<"from"|"until"|null>(null),active=useRef(true);
  const dates=groupHistoryDateRange(from,until);
  const filter=useMemo(()=>({term,senderId:sender?.id,mediaOnly,from:dates.from,until:dates.until}),[term,sender?.id,mediaOnly,dates.from,dates.until]);
  const history=useGroupHistoryPages(params.threadId,filter,dates.invalid);
  const {identities}=useGroupConversation(params.threadId,user?.id,Boolean(user?.id),history.rows.map(row=>row.senderId));
  useEffect(()=>{active.current=true;return()=>{active.current=false;if(pickerRef.current&&Platform.OS==="android")void DateTimePickerAndroid.dismiss("date").catch(()=>undefined);};},[]);
  useEffect(()=>{if(!senderOpen)return;let live=true;setMembers([]);setMembersError(false);setMembersLoading(true);
    void(async()=>{try{let offset:number|null=0;const all:ChatGroupMember[]=[];while(offset!==null&&live){const page=await loadChatGroupMemberPage(params.threadId,"",offset,100);all.push(...page.members);offset=page.nextOffset;}if(live)setMembers([...new Map(all.map(member=>[member.id,member])).values()]);}catch{if(live)setMembersError(true);}finally{if(live)setMembersLoading(false);}})();
    return()=>{live=false;};
  },[senderOpen,params.threadId,user?.id,memberAttempt]);
  const openDate=(kind:"from"|"until")=>{if(pickerRef.current)return;pickerRef.current=kind;setPicker(kind);const value=(kind==="from"?from:until)??new Date();
    if(Platform.OS==="android")try{DateTimePickerAndroid.open({mode:"date",value,onChange:(event,date)=>{if(!active.current||pickerRef.current!==kind)return;pickerRef.current=null;setPicker(null);if(event.type==="set"&&date)(kind==="from"?setFrom:setUntil)(date);}});}catch{pickerRef.current=null;setPicker(null);}
  };
  const closePicker=()=>{pickerRef.current=null;setPicker(null);};
  const pill=(label:string,action:()=>void,selected=false)=><Pressable accessibilityRole="button" accessibilityState={{selected}} onPress={action} style={[s.pill,selected&&s.pillSelected]}><Text style={[s.pillText,selected&&s.pillTextSelected]}>{label}</Text></Pressable>;
  return <SafeAreaView style={s.root}><View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel={chatT("backToChats")} onPress={()=>navigation.goBack()} style={s.icon}><ChevronLeft color={c.text}/></Pressable><Text style={s.title}>{chatT("groupHistorySearch")}</Text></View>
    <View style={s.search}><Search size={20} color={c.muted}/><TextInput accessibilityLabel={chatT("groupHistorySearch")} placeholder={chatT("groupHistorySearch")} placeholderTextColor={c.muted} value={term} onChangeText={value=>setTerm(value.slice(0,200))} autoCorrect={false} style={s.input}/></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.filters} contentContainerStyle={{gap:8,paddingHorizontal:12}}>
      {pill(chatT("groupHistoryAll"),()=>setMediaOnly(false),!mediaOnly)}{pill(chatT("groupHistoryMedia"),()=>setMediaOnly(true),mediaOnly)}
      {pill(sender?groupMemberName(sender):chatT("groupHistorySender"),()=>{setSenderQuery("");setSenderOpen(true);},Boolean(sender))}
      {pill(from?chatDate(from,{year:"numeric",month:"short",day:"numeric"}):chatT("groupHistoryFrom"),()=>openDate("from"),Boolean(from))}{pill(until?chatDate(until,{year:"numeric",month:"short",day:"numeric"}):chatT("groupHistoryUntil"),()=>openDate("until"),Boolean(until))}
      {pill(chatT("groupResetFilters"),()=>{setTerm("");setSender(undefined);setFrom(undefined);setUntil(undefined);setMediaOnly(false);})}
    </ScrollView>
    {dates.invalid?<Text accessibilityLiveRegion="polite" style={s.error}>{chatT("groupInvalidDates")}</Text>:null}
    {Platform.OS!=="android"&&picker?<><DateTimePicker mode="date" display="spinner" locale={chatLocale()} value={(picker==="from"?from:until)??new Date()} onChange={(event,date)=>{if(event.type==="set"&&date)(picker==="from"?setFrom:setUntil)(date);}}/><Pressable accessibilityRole="button" onPress={closePicker} style={s.icon}><Text style={s.link}>{chatT("close")}</Text></Pressable></>:null}
    <FlatList data={history.rows} keyExtractor={row=>row.id} keyboardShouldPersistTaps="handled" onEndReached={()=>{if(!history.error)history.more();}} onEndReachedThreshold={.3} contentContainerStyle={{paddingBottom:24}}
      renderItem={({item})=>{const photo=item.attachments?.find(file=>file.type==="image")?.uri||(item.mediaType==="image"?item.mediaUrl:undefined),author=identities[item.senderId];return <Pressable accessibilityRole="button" accessibilityHint={chatT("messageResultHint")} onPress={()=>navigation.navigate("ChatDetail",{threadId:params.threadId,threadType:"group",focusMessageId:item.id})} style={s.result}>{photo?<Image source={{uri:photo}} resizeMode="cover" style={s.thumbnail}/>:mediaOnly?<View style={s.file}><File color={c.primary}/></View>:null}<View style={s.resultCopy}><Text style={s.author}>{author?groupMemberName(author):chatT("member")}</Text><Text numberOfLines={3} style={s.body}>{item.content||chatT(item.kind==="voice"?"voiceMessage":item.kind==="location"?"sharedLocationPreview":item.kind==="shared_post"?"sharedPostPreview":"attachment")}</Text><Text style={s.time}>{chatDate(item.createdAt,{year:"numeric",month:"short",day:"numeric"})} · {chatTime(item.createdAt)}</Text></View></Pressable>;}}
      ListEmptyComponent={!history.loading&&!history.error&&!dates.invalid?<Text style={s.empty}>{chatT("noMatches")}</Text>:null}
      ListFooterComponent={<View style={s.status}>{history.loading?<ActivityIndicator color={c.primary}/>:null}{history.error?<Pressable accessibilityRole="button" onPress={history.retry} style={s.retry}><Text style={s.error}>{chatT("statusLoadFailed")}</Text><Text style={s.link}>{chatT("retry")}</Text></Pressable>:null}</View>}/>
    <ChatModal title={chatT("groupHistorySender")} visible={senderOpen} transparent onRequestClose={()=>setSenderOpen(false)}><View style={s.modal}><Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={()=>setSenderOpen(false)}/><View style={s.sheet}><TextInput accessibilityLabel={chatT("searchGroupMembers")} placeholder={chatT("searchGroupMembers")} value={senderQuery} onChangeText={setSenderQuery} style={[s.input,{flex:0,paddingHorizontal:8}]}/><FlatList data={members.filter(member=>(`${groupMemberName(member)} ${member.name} ${member.handle??""}`).toLocaleLowerCase(chatLocale()).includes(senderQuery.toLocaleLowerCase(chatLocale())))} keyExtractor={member=>member.id} keyboardShouldPersistTaps="handled" ListHeaderComponent={<Pressable accessibilityRole="button" onPress={()=>{setSender(undefined);setSenderOpen(false);}} style={s.result}><Text style={s.link}>{chatT("groupAllMembers")}</Text></Pressable>} renderItem={({item})=><Pressable accessibilityRole="button" onPress={()=>{setSender(item);setSenderOpen(false);}} style={s.result}><Text style={s.body}>{groupMemberName(item)}</Text></Pressable>} ListFooterComponent={membersLoading?<ActivityIndicator color={c.primary}/>:membersError?<Pressable onPress={()=>setMemberAttempt(value=>value+1)} style={s.retry}><Text style={s.link}>{chatT("retry")}</Text></Pressable>:null}/></View></View></ChatModal>
  </SafeAreaView>;
}
const s=StyleSheet.create({root:{flex:1,backgroundColor:c.background},header:{flexDirection:"row",alignItems:"center",padding:12,gap:8,backgroundColor:c.surface},icon:{minWidth:48,minHeight:48,alignItems:"center",justifyContent:"center"},title:{flex:1,color:c.text,fontSize:18,fontWeight:"700"},search:{flexDirection:"row",alignItems:"center",gap:8,margin:12,paddingHorizontal:12,borderRadius:14,backgroundColor:c.surface},input:{flex:1,minHeight:48,color:c.text,fontSize:14},filters:{flexGrow:0,maxHeight:64,marginBottom:8},pill:{minHeight:48,paddingHorizontal:12,borderRadius:12,backgroundColor:c.surface,alignItems:"center",justifyContent:"center"},pillSelected:{backgroundColor:c.primary},pillText:{color:c.text,fontSize:13},pillTextSelected:{color:"white"},result:{minHeight:64,flexDirection:"row",gap:12,marginHorizontal:12,paddingVertical:12,borderBottomWidth:1,borderBottomColor:c.line},resultCopy:{flex:1},thumbnail:{width:64,height:64,borderRadius:10},file:{width:64,height:64,backgroundColor:c.primarySoft,borderRadius:10,alignItems:"center",justifyContent:"center"},author:{fontSize:12,fontWeight:"700",color:c.muted,marginBottom:4},body:{fontSize:14,lineHeight:20,color:c.text},time:{fontSize:11,color:c.muted,marginTop:6},error:{color:c.muted,fontSize:13,padding:12},empty:{textAlign:"center",padding:24,color:c.muted},status:{padding:16,alignItems:"center"},retry:{minHeight:48,alignItems:"center",justifyContent:"center"},link:{color:c.primary,fontWeight:"600"},modal:{flex:1,backgroundColor:"rgba(0,0,0,.3)",justifyContent:"center",padding:16},sheet:{height:"80%",maxHeight:"85%",backgroundColor:c.surface,borderRadius:20,padding:16}});
