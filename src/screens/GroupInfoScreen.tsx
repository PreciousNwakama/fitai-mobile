import {GroupDetailsControls} from "../components/chat/GroupDetailsControls";
import {useGroupManagement} from "../data/useGroupManagement";
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ChevronLeft, ChevronDown, ChevronUp, Plus, Search } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, AppState, FlatList, Image, Pressable, ScrollView, SectionList, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useAuth } from "../data/auth";
import { supabase } from "../lib/supabase";
import type { RootStackParamList } from "../navigation";
import { loadChatGroupMemberPage, type ChatGroupMember, type ChatGroupMemberPage } from "../services/ChatCreationService";
import { chatT, chatNumber, chatDirectoryInitial, chatCompareNames } from "../utils/chatLocalization";
import { getFruitEmoji } from "../utils/avatar";
import { chatPalette as c } from "../theme/chatPalette";
import { GroupPersonalControls } from "../components/chat/GroupPersonalControls";

export function groupMemberName(member:ChatGroupMember) { return member.alias?.trim() || member.name || member.handle || chatT("member"); }
export function groupMemberSections(members:ChatGroupMember[]) {
  const groups = new Map<string,ChatGroupMember[]>();
  for(const member of members) {
    const key = member.role === "owner" ? "owner" : member.role === "admin" ? "admin" : chatDirectoryInitial(groupMemberName(member));
    groups.set(key,[...(groups.get(key) ?? []),member]);
  }
  return [...groups.entries()].sort(([a],[b]) => a === b ? 0 : a === "owner" ? -1 : b === "owner" ? 1 : a === "admin" ? -1 : b === "admin" ? 1 : chatCompareNames(a,b))
    .map(([key,data])=>({key,title:key === "owner" ? chatT("groupOwner") : key === "admin" ? chatT("groupAdmins") : key,data:data.sort((a,b)=>chatCompareNames(groupMemberName(a),groupMemberName(b))||a.id.localeCompare(b.id))}));
}

// Each effect owns its channel, including remounts while removal is pending.
let subscriptionInstance = 0;
function useMemberPages(threadId:string, query:string, all:boolean) {
  const {user}=useAuth();
  const scope=JSON.stringify([user?.id,threadId,query,all]);
  const [result,setResult]=useState<{scope:string;page?:ChatGroupMemberPage;loading:boolean;error:boolean}>({scope:"",loading:true,error:false});
  const generation=useRef(0), refreshRef=useRef<() => void>(()=>undefined), nextRef=useRef<() => void>(()=>undefined);
  useEffect(()=>{
    let active=true,busy=false,page:ChatGroupMemberPage|undefined;
    const publish=(loading:boolean,error=false)=>{if(active)setResult({scope,page,loading,error});};
    const load=async(reset:boolean)=>{
      if(!active)return;
      if(!user?.id){page=undefined;publish(false,true);return;}
      if(!reset && (busy || !page || page.nextOffset===null))return;
      const request=++generation.current;busy=true;publish(true);
      try {
        let next=await loadChatGroupMemberPage(threadId,query,reset?0:page!.nextOffset!,all?100:reset?19:40);
        if(all || reset && page && page.members.length>19) {
          const retainCount=page?.members.length??19;
          while(next.nextOffset!==null && (all || next.members.length<retainCount) && active && request===generation.current) {
            const more=await loadChatGroupMemberPage(threadId,query,next.nextOffset,all?100:Math.min(40,retainCount-next.members.length));
            next={...more,members:[...next.members,...more.members]};
          }
        }
        if(!active||request!==generation.current)return;
        const members=reset?next.members:[...page!.members,...next.members];
        page={...next,members:[...new Map(members.map(member=>[member.id,member])).values()]};publish(false);
      } catch (error) {if(active&&request===generation.current){if(error&&typeof error==="object"&&"code" in error&&["42501","PGRST301"].includes(String(error.code)))page=undefined;publish(false,true);}}
      finally {if(request===generation.current)busy=false;}
    };
    refreshRef.current=()=>{void load(true);};nextRef.current=()=>{void load(false);};
    const timer=setTimeout(()=>{void load(true);},query?250:0);
    const foreground=AppState.addEventListener("change",state=>{if(state==="active")void load(true);});
    const interval=setInterval(()=>{if(AppState.currentState==="active"&&!busy)void load(true);},30000);
    const channel=user?.id ? supabase?.channel(`group-info:${user.id}:${threadId}:${all}:${++subscriptionInstance}`)
      .on("postgres_changes",{event:"*",schema:"public",table:"message_thread_members",filter:`thread_id=eq.${threadId}`},()=>{void load(true);})
      .on("postgres_changes",{event:"UPDATE",schema:"public",table:"message_threads",filter:`id=eq.${threadId}`},()=>{void load(true);}) : undefined;
    channel?.subscribe(status=>{if(!active)return;if(status==="SUBSCRIBED")void load(true);else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT")publish(false,true);});
    return()=>{active=false;++generation.current;clearTimeout(timer);clearInterval(interval);foreground.remove();refreshRef.current=()=>undefined;nextRef.current=()=>undefined;if(channel)void supabase?.removeChannel(channel);};
  },[scope,threadId,query,all,user?.id]);
  useFocusEffect(useCallback(()=>{refreshRef.current();},[threadId,user?.id,all]));
  return {...(result.scope===scope?result:{page:undefined,loading:true,error:false}),refresh:()=>refreshRef.current(),more:()=>nextRef.current()};
}

function Avatar({member,size=48}:{member:ChatGroupMember;size?:number}) {
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[member.avatarUrl]);
  return <View accessible={false} style={[s.avatar,{width:size,height:size}]}>{member.avatarUrl&&!failed ? <Image source={{uri:member.avatarUrl}} onError={()=>setFailed(true)} style={{width:size,height:size}}/> : <Text style={{fontSize:size*.55}}>{getFruitEmoji(member.name||member.handle)}</Text>}</View>;
}
function Status({loading,error,retry}:{loading:boolean;error:boolean;retry:()=>void}) {
  return <View style={s.status}>{loading?<ActivityIndicator accessibilityLabel={chatT("loading")} color={c.primary}/>:null}{error?<><Text style={s.subtitle}>{chatT("statusLoadFailed")}</Text><Pressable accessibilityRole="button" onPress={retry} style={s.retry}><Text style={s.link}>{chatT("retry")}</Text></Pressable></>:null}</View>;
}

export function GroupInfoScreen() {
  const navigation=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {params}=useRoute<RouteProp<RootStackParamList,"GroupInfo">>();useTranslation();
  useGroupManagement(params.threadId);
  const {width,fontScale}=useWindowDimensions();
  const columns=width>=390&&fontScale<=1.2?5:4;
  const [expanded,setExpanded]=useState(false);
  const {page,loading,error,refresh,more}=useMemberPages(params.threadId,"",false);
  const members=page?.members??[];
  const tiles: Array<ChatGroupMember | "add">=[...(expanded?members:members.slice(0,19)),"add"];
  return <SafeAreaView style={s.root}>
    <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel={chatT("backToChats")} onPress={()=>navigation.goBack()} style={s.icon}><ChevronLeft color={c.text}/></Pressable><Text style={s.title} numberOfLines={1}>{chatT("groupInfo")}{page?` (${chatNumber(page.total)})`:""}</Text><Pressable accessibilityRole="button" accessibilityLabel={chatT("searchGroupMembers")} onPress={()=>navigation.navigate("GroupMembers",params)} style={s.icon}><Search color={c.primary}/></Pressable></View>
    <FlatList key={columns} data={page?tiles:[]} numColumns={columns} keyExtractor={item=>typeof item==="string"?item:item.id} contentContainerStyle={s.grid} onRefresh={refresh} refreshing={loading&&Boolean(page)} onEndReached={()=>{if(expanded&&!error)more();}} onEndReachedThreshold={.3}
      ListHeaderComponent={page?<Text style={s.groupTitle}>{page.title}</Text>:null}
      renderItem={({item})=>typeof item==="string"?<View style={[s.tile,{width:`${100/columns}%`}]}><Pressable accessibilityRole="button" accessibilityLabel={chatT("addGroupMembers")} accessibilityHint={chatT("groupContactInviteHelp")} onPress={()=>navigation.navigate("GroupInviteContacts",params)} style={[s.add,s.avatar]}><Plus color={c.primary}/></Pressable><Text style={s.tileName}>{chatT("addGroupMembers")}</Text></View>:<Pressable accessibilityRole="button" accessibilityLabel={groupMemberName(item)} onPress={()=>navigation.navigate("UserProfile",{userId:item.id})} style={[s.tile,{width:`${100/columns}%`}]}><Avatar member={item}/><Text numberOfLines={1} style={s.tileName}>{groupMemberName(item)}</Text></Pressable>}
      ListFooterComponent={<><Status loading={loading} error={error} retry={refresh}/>{page&&page.total>19?<Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>{setExpanded(!expanded);if(!expanded)more();}} style={s.expand}><Text style={s.link}>{chatT(expanded?"fewerGroupMembers":"moreGroupMembers")}</Text>{expanded?<ChevronUp color={c.primary} size={18}/>:<ChevronDown color={c.primary} size={18}/>}</Pressable>:null}{page?<><GroupDetailsControls threadId={params.threadId} onChanged={refresh}><GroupPersonalControls threadId={params.threadId} onChanged={refresh} onSearch={()=>navigation.navigate("GroupHistory",params)}/></GroupDetailsControls></>:null}</>}/>
  </SafeAreaView>;
}

export function GroupMembersScreen() {
  const navigation=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {params}=useRoute<RouteProp<RootStackParamList,"GroupMembers">>();const {i18n}=useTranslation();
  useGroupManagement(params.threadId);
  const [query,setQuery]=useState("");const {page,loading,error,refresh}=useMemberPages(params.threadId,query,true);
  const list=useRef<SectionList<ChatGroupMember>>(null);
  const jumpTarget=useRef<number|null>(null),jumpAttempts=useRef(0),jumpTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  useEffect(()=>()=>{if(jumpTimer.current)clearTimeout(jumpTimer.current);jumpTarget.current=null;},[params.threadId,query]);
  const sections=useMemo(()=>groupMemberSections(page?.members??[]),[page,i18n.language]);
  const letters=sections.map((section,index)=>({section,index})).filter(({section})=>!["owner","admin"].includes(section.key));
  return <SafeAreaView style={s.root}><View style={s.searchHeader}><Search color={c.muted} size={20}/><TextInput accessibilityLabel={chatT("searchGroupMembers")} placeholder={chatT("searchGroupMembers")} placeholderTextColor={c.muted} value={query} onChangeText={value=>setQuery(value.slice(0,100))} autoCorrect={false} style={s.input}/><Pressable accessibilityRole="button" onPress={()=>navigation.goBack()} style={s.icon}><Text style={s.link}>{chatT("cancel")}</Text></Pressable></View>
    <View style={s.directory}><SectionList ref={list} sections={sections} keyExtractor={member=>member.id} keyboardShouldPersistTaps="handled" stickySectionHeadersEnabled onRefresh={refresh} refreshing={loading&&Boolean(page)} initialNumToRender={20}
      renderSectionHeader={({section})=><Text accessibilityRole="header" style={s.sectionTitle}>{section.title}</Text>}
      renderItem={({item})=><Pressable accessibilityRole="button" accessibilityLabel={groupMemberName(item)} onPress={()=>navigation.navigate("UserProfile",{userId:item.id})} style={s.memberRow}><Avatar member={item}/><View style={s.memberCopy}><Text style={s.memberName}>{groupMemberName(item)}</Text>{item.alias&&item.name?<Text style={s.subtitle}>{item.name}</Text>:item.handle?<Text style={s.subtitle}>{item.handle}</Text>:null}</View></Pressable>}
      onScrollToIndexFailed={({averageItemLength,index})=>{
        list.current?.getScrollResponder()?.scrollTo({y:averageItemLength*index,animated:false});
        if(jumpTimer.current)clearTimeout(jumpTimer.current);
        if(jumpTarget.current!==null&&jumpAttempts.current++<3)jumpTimer.current=setTimeout(()=>{if(jumpTarget.current!==null)list.current?.scrollToLocation({sectionIndex:jumpTarget.current,itemIndex:0,viewOffset:32,animated:true});},200);
      }}
      ListEmptyComponent={!loading&&!error?<Text style={s.statusText}>{chatT("groupNoMembers")}</Text>:null} ListFooterComponent={<Status loading={loading} error={error} retry={refresh}/>}/>
      {letters.length?<ScrollView style={s.index} contentContainerStyle={{paddingVertical:4}} showsVerticalScrollIndicator={false}>{letters.map(({section,index})=><Pressable key={section.key} accessibilityRole="button" accessibilityLabel={section.title} onPress={()=>{if(jumpTimer.current)clearTimeout(jumpTimer.current);jumpTarget.current=index;jumpAttempts.current=0;list.current?.scrollToLocation({sectionIndex:index,itemIndex:0,viewOffset:32,animated:true});}} style={s.indexItem}><Text style={s.indexText}>{section.title}</Text></Pressable>)}</ScrollView>:null}
    </View>
  </SafeAreaView>;
}
const s=StyleSheet.create({
  root:{flex:1,backgroundColor:c.background},header:{flexDirection:"row",alignItems:"center",padding:12,gap:8,backgroundColor:c.surface,borderBottomWidth:1,borderBottomColor:c.line},icon:{minWidth:48,minHeight:48,alignItems:"center",justifyContent:"center"},title:{flex:1,color:c.text,fontSize:18,fontWeight:"700",textAlign:"center"},grid:{padding:12,paddingBottom:28},groupTitle:{color:c.text,fontSize:18,fontWeight:"700",margin:12},tile:{alignItems:"center",paddingVertical:12,paddingHorizontal:4},avatar:{borderRadius:12,overflow:"hidden",backgroundColor:c.primarySoft,alignItems:"center",justifyContent:"center"},tileName:{color:c.text,fontSize:12,lineHeight:18,marginTop:6,maxWidth:"100%"},add:{width:48,height:48,borderWidth:1,borderStyle:"dashed",borderColor:c.primary},expand:{minHeight:48,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:6},link:{color:c.primary,fontSize:13,fontWeight:"600"},status:{padding:12,alignItems:"center",gap:8},retry:{minHeight:48,paddingHorizontal:18,justifyContent:"center"},subtitle:{color:c.muted,fontSize:12,lineHeight:18},coming:{color:c.muted,fontSize:12,lineHeight:18,textAlign:"center",padding:12},searchHeader:{flexDirection:"row",alignItems:"center",gap:8,paddingHorizontal:16,paddingVertical:10,backgroundColor:c.surface},input:{flex:1,minHeight:48,color:c.text,fontSize:14},directory:{flex:1,flexDirection:"row"},memberRow:{flexDirection:"row",alignItems:"center",gap:12,padding:12,marginHorizontal:8,borderBottomWidth:1,borderBottomColor:c.line},memberCopy:{flex:1},memberName:{color:c.text,fontSize:15,lineHeight:22},sectionTitle:{backgroundColor:c.background,paddingHorizontal:20,paddingVertical:8,color:c.muted,fontSize:13,fontWeight:"600"},index:{width:36,flexGrow:0},indexItem:{minHeight:32,alignItems:"center",justifyContent:"center"},indexText:{color:c.primary,fontSize:11,fontWeight:"600"},statusText:{textAlign:"center",color:c.muted,padding:24}
});
