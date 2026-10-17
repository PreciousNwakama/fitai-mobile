import {useCallback,useEffect,useRef,useState} from "react";
import {useFocusEffect} from "@react-navigation/native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {useTranslation} from "react-i18next";
import {ActivityIndicator,AppState,Modal,Pressable,Text,View} from "react-native";
import {Check,ChevronRight,Plus,Search} from "lucide-react-native";
import {useAuth} from "../data/auth";
import {ChannelAvatar} from "./ChannelAvatar";
import {loadChannelInbox,markChannelsRead,newChannelReadRequestId,subscribeChannelInbox,type InboxChannel,type ChannelInboxCursor} from "../services/ChannelInboxService";

export function ChannelInbox({refreshing=false,onSearch,onCreate,onOpen}:{refreshing?:boolean;onSearch:()=>void;onCreate:()=>void;onOpen:(id:string)=>void}){
 const {user}=useAuth(),account=user?.id??"",{t}=useTranslation(),insets=useSafeAreaInsets();
 const [value,setValue]=useState<{account:string;items:InboxChannel[];next?:ChannelInboxCursor}>({account:"",items:[]});
 const [loading,setLoading]=useState(false),[failed,setFailed]=useState(false),[partial,setPartial]=useState(false),[menu,setMenu]=useState(false),[selecting,setSelecting]=useState(false),[all,setAll]=useState(false),[selected,setSelected]=useState<string[]>([]),[excluded,setExcluded]=useState<string[]>([]),[marking,setMarking]=useState(false);
 const alive=useRef(true),queued=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const [markFailed,setMarkFailed]=useState(false);
 const generation=useRef(0),busy=useRef(false),markBusy=useRef(false),owner=useRef(account);owner.current=account;
 const lastMark=useRef<Parameters<typeof markChannelsRead>[1]>(undefined),attempted=useRef<ChannelInboxCursor>(undefined);
 const load=useCallback(async(cursor?:ChannelInboxCursor)=>{
  if(!alive.current||!account)return;if(busy.current){if(!cursor)queued.current=true;return;}busy.current=true;attempted.current=cursor;const ticket=++generation.current;setLoading(true);setFailed(false);
  try{const page=await loadChannelInbox(account,cursor);if(owner.current===account&&ticket===generation.current)setValue(old=>({account,items:cursor&&old.account===account?[...old.items,...page.items.filter(item=>!old.items.some(row=>row.id===item.id))]:page.items,next:page.next}));}
  catch{if(owner.current===account&&ticket===generation.current)setFailed(true);}
  finally{if(ticket===generation.current){busy.current=false;setLoading(false);if(queued.current){queued.current=false;void load();}}}
 },[account]);
 useEffect(()=>{generation.current++;busy.current=false;queued.current=false;markBusy.current=false;lastMark.current=undefined;setValue({account,items:[]});setMenu(false);setSelecting(false);setAll(false);setSelected([]);setExcluded([]);setMarking(false);setPartial(false);setMarkFailed(false);setFailed(false);},[account]);
 useFocusEffect(useCallback(()=>{void load();return()=>{generation.current++;busy.current=false;};},[load]));
 useEffect(()=>{if(!account)return;const stop=subscribeChannelInbox(account,()=>void load()),sub=AppState.addEventListener("change",state=>{if(state==="active")void load();});return()=>{stop();sub.remove();};},[account,load]);
 const wasRefreshing=useRef(false);
 useEffect(()=>{if(wasRefreshing.current&&!refreshing)void load();wasRefreshing.current=refreshing;},[refreshing,load]);
 const clearSelection=()=>{setSelecting(false);setAll(false);setSelected([]);setExcluded([]);setPartial(false);setMarkFailed(false);lastMark.current=undefined;};
 const mark=async(options:Parameters<typeof markChannelsRead>[1])=>{
  if(!account||markBusy.current)return;markBusy.current=true;setMarking(true);setMarkFailed(false);setPartial(false);lastMark.current={...options,requestId:options?.requestId??newChannelReadRequestId()};
  try{const result=await markChannelsRead(account,lastMark.current);if(!alive.current||owner.current!==account)return;lastMark.current=undefined;setAll(false);setExcluded([]);setSelected(result.failed);setSelecting(result.failed.length>0);setPartial(result.failed.length>0);void load();}
  catch{if(alive.current&&owner.current===account)setMarkFailed(true);}
  finally{if(alive.current&&owner.current===account){markBusy.current=false;setMarking(false);}}
 };
 const items=value.account===account?value.items:[];
 if(!account)return <Text>{t("channelMenu.signIn")}</Text>;
 const button=(label:string,action:()=>void,disabled=false)=><Pressable accessibilityRole="button" disabled={disabled} onPress={action} style={{minHeight:48,justifyContent:"center",padding:12,borderRadius:14,backgroundColor:"#EEE7FF",opacity:disabled?0.5:1}}><Text style={{color:"#6B38D4",fontWeight:"600"}}>{label}</Text></Pressable>;
 return <View style={{gap:12}}>
  <View style={{flexDirection:"row",alignItems:"center"}}><Text accessibilityRole="header" style={{flex:1,color:"#1A1A2E",fontSize:22,fontWeight:"700"}}>{t("channelDirectory.heading")}</Text><Pressable accessibilityRole="button" accessibilityLabel={t("channelDirectory.search")} onPress={onSearch} style={{padding:12}}><Search color="#6B38D4" size={24}/></Pressable><Pressable accessibilityRole="button" accessibilityLabel={t("channelInbox.actions")} disabled={marking} onPress={()=>setMenu(true)} style={{padding:12}}><Plus color="#6B38D4" size={26}/></Pressable></View>
  {selecting?<View style={{gap:8}}><Text>{all?(excluded.length?t("channelInbox.allExcept",{count:excluded.length}):t("channelInbox.allSelected")):t("chatUi.groupContactsSelected",{total:selected.length})}</Text><View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>{button(t("channelInbox.selectAll"),()=>{setAll(true);setSelected([]);setExcluded([]);},marking)}{button(t("channelInbox.markSelected"),()=>void mark({ids:selected,all,excluded}),marking||(!all&&!selected.length))}{button(t("common.cancel"),clearSelection,marking)}</View></View>:null}
  {items.map(row=>{const checked=all?!excluded.includes(row.id):selected.includes(row.id);return <Pressable key={row.id} accessibilityRole={selecting?"checkbox":"button"} accessibilityState={selecting?{checked,disabled:marking}:undefined} accessibilityLabel={`${row.title}, ${t("chatUi.unread",{count:row.unread})}`} disabled={marking} onPress={()=>{if(!selecting){onOpen(row.id);return;}if(all)setExcluded(old=>checked?[...old,row.id]:old.filter(id=>id!==row.id));else setSelected(old=>checked?old.filter(id=>id!==row.id):[...old,row.id]);}} style={{minHeight:82,flexDirection:"row",alignItems:"center",gap:12,paddingVertical:12,borderBottomWidth:1,borderBottomColor:"#E8E1EB"}}><ChannelAvatar uri={row.avatar}/><View style={{flex:1}}><Text numberOfLines={1} style={{color:"#1A1A2E",fontWeight:row.unread?"800":"600",fontSize:16}}>{row.title}</Text><Text style={{color:"#494454"}}>{t(`channelDirectory.${row.category.toLowerCase()}`,{defaultValue:row.category})}</Text></View>{selecting?(checked?<Check color="#6B38D4"/>:<View style={{width:22,height:22,borderWidth:1,borderRadius:5,borderColor:"#9B8FAB"}}/>):row.unread?<View style={{borderRadius:12,backgroundColor:"#6B38D4",paddingHorizontal:8,paddingVertical:4}}><Text style={{color:"#fff"}}>{row.unread>99?"99+":row.unread}</Text></View>:<ChevronRight color="#9B8FAB"/>}</Pressable>;})}
  {loading||marking?<ActivityIndicator accessibilityLabel={t("common.loading")} color="#6B38D4"/>:null}
  {partial?<Text accessibilityRole="alert">{t("channelInbox.partial")}</Text>:null}
  {failed||markFailed?<View><Text accessibilityRole="alert">{t("common.error")}</Text>{button(t("common.retry"),()=>markFailed&&lastMark.current?void mark(lastMark.current):void load(attempted.current),marking||loading)}</View>:null}
  {!loading&&!failed&&!items.length?<Text>{t("channelDirectory.empty")}</Text>:null}
  {value.account===account&&value.next&&!failed?button(t("channelManagement.more"),()=>void load(value.next),loading||marking):null}
  <Modal transparent visible={menu} animationType="fade" onRequestClose={()=>setMenu(false)}><View style={{flex:1,justifyContent:"flex-end",backgroundColor:"#170B2A55"}}><Pressable accessibilityRole="button" accessibilityLabel={t("common.close")} onPress={()=>setMenu(false)} style={{position:"absolute",inset:0}}/><View style={{padding:20,paddingBottom:Math.max(30,insets.bottom+20),gap:10,borderTopLeftRadius:24,borderTopRightRadius:24,backgroundColor:"#FCFAFD"}}>{button(t("channelDirectory.create"),()=>{setMenu(false);onCreate();})}{button(t("channelInbox.select"),()=>{setMenu(false);setSelecting(true);})}{button(t("channelInbox.markAll"),()=>{setMenu(false);void mark({all:true});})}{button(t("common.close"),()=>setMenu(false))}</View></View></Modal>
 </View>;
}
