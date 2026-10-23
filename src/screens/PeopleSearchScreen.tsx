import {useEffect,useRef,useState} from "react";
import {ActivityIndicator,FlatList,Pressable,Text,TextInput,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {ChevronLeft,Search,X} from "lucide-react-native";
import {ProfileQrActions} from "../components/ProfileQrActions";
import {useNavigation} from "@react-navigation/native";
import type {NativeStackNavigationProp} from "@react-navigation/native-stack";
import {useTranslation} from "react-i18next";
import type {RootStackParamList} from "../navigation";
import {useAuth} from "../data/auth";
import {ProfileAvatar} from "../components/ProfileAvatar";
import {chatPalette as c} from "../theme/chatPalette";
import {chatT} from "../utils/chatLocalization";
import {normalizePeopleQuery,searchPeople,type PeopleResult} from "../services/PeopleSearchService";

export function PeopleSearchScreen(){
 const {t}=useTranslation(),{user}=useAuth(),navigation=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
 const [text,setText]=useState(""),[paging,setPaging]=useState({scope:"",offset:0}),[retry,setRetry]=useState(0);
 const query=normalizePeopleQuery(text),scope=JSON.stringify([user?.id,query]);
 const page=paging.scope===scope?paging.offset:0;
 const current=useRef(scope);current.current=scope;
 const [result,setResult]=useState<{scope:string;items:PeopleResult[];loading:boolean;error:boolean;more:boolean}>({scope:"",items:[],loading:false,error:false,more:false});
 useEffect(()=>{
   if(!user?.id||query.length<2)return;
   let active=true;const abort=new AbortController();
   setResult(previous=>({scope,items:previous.scope===scope?previous.items:[],loading:true,error:false,more:false}));
   const timer=setTimeout(()=>{
     void searchPeople(query,page,abort.signal).then(items=>{
       if(!active||current.current!==scope)return;
       setResult(previous=>({scope,items:page===0?items:[...new Map([...(previous.scope===scope?previous.items:[]),...items].map(item=>[item.id,item])).values()],loading:false,error:false,more:items.length===30}));
     }).catch(()=>{if(active&&current.current===scope)setResult(previous=>({...previous,loading:false,error:true}));});
   },page===0?300:0);
   return()=>{active=false;clearTimeout(timer);abort.abort();};
 },[scope,query,user?.id,page,retry]);
 const valid=result.scope===scope&&query.length>=2;
 const items=valid?result.items:[],loading=valid&&result.loading,error=valid&&result.error;
 const change=(value:string)=>{setText(value);setPaging({scope:"",offset:0});};
 const button={minWidth:48,minHeight:48,alignItems:"center" as const,justifyContent:"center" as const};
 return <SafeAreaView edges={["top","bottom"]} style={{flex:1,backgroundColor:"#F6F3EB"}}>
   <View style={{flexDirection:"row",alignItems:"center",padding:12,gap:8}}>
     <Pressable accessibilityRole="button" accessibilityLabel={chatT("back")} onPress={()=>navigation.goBack()} style={button}><ChevronLeft color={c.primary}/></Pressable>
     <Text accessibilityRole="header" style={{flex:1,fontSize:24,fontWeight:"700",color:c.text}}>{t("peopleSearch.title")}</Text>
   </View>
   <View style={{marginHorizontal:16,marginBottom:12,paddingHorizontal:12,borderRadius:20,backgroundColor:c.primarySoft,flexDirection:"row",alignItems:"center"}}>
     <Search size={20} color={c.primary}/><TextInput autoFocus autoCapitalize="none" autoCorrect={false} returnKeyType="search" accessibilityLabel={t("peopleSearch.placeholder")} placeholder={t("peopleSearch.placeholder")} placeholderTextColor={c.muted} value={text} onChangeText={change} style={{flex:1,minHeight:52,padding:10,color:c.text,fontSize:16}}/>
     {text?<Pressable accessibilityRole="button" accessibilityLabel={t("peopleSearch.clear")} onPress={()=>change("")} style={button}><X color={c.primary} size={20}/></Pressable>:null}
   </View>
   <View style={{paddingHorizontal:16,paddingBottom:12}}><ProfileQrActions onScan={()=>navigation.navigate("ProfileScanner")} onShow={()=>navigation.navigate("MyProfileQr")}/></View>
   <FlatList data={items} keyExtractor={item=>item.id} keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,gap:8}}
     renderItem={({item})=><Pressable accessibilityRole="button" accessibilityLabel={`${item.name} ${item.handle?`@${item.handle.replace(/^@/,"")}`:""}`} onPress={()=>navigation.navigate("UserProfile",{userId:item.id})} style={{flexDirection:"row",alignItems:"center",gap:12,padding:14,borderRadius:18,backgroundColor:"#FFFDF9",minHeight:76}}><ProfileAvatar uri={item.avatarUrl} name={item.name}/><View style={{flex:1}}><Text style={{fontSize:17,fontWeight:"700",color:c.text}}>{item.name||chatT("member")}</Text>{item.handle?<Text style={{fontSize:15,color:c.muted}}>@{item.handle.replace(/^@/,"")}</Text>:null}</View></Pressable>}
     ListEmptyComponent={!loading&&!error?<Text accessibilityLiveRegion="polite" style={{color:c.muted,padding:16}}>{t(query.length<2?"peopleSearch.hint":"peopleSearch.empty")}</Text>:null}
     ListFooterComponent={<View style={{paddingVertical:16,gap:8}}>{loading?<ActivityIndicator accessibilityLabel={chatT("loading")} color={c.primary}/>:null}{error?<><Text accessibilityLiveRegion="polite" style={{color:c.text}}>{chatT("searchError")}</Text><Pressable accessibilityRole="button" onPress={()=>setRetry(n=>n+1)} style={button}><Text style={{color:c.primary}}>{chatT("retry")}</Text></Pressable></>:valid&&result.more&&!loading?<Pressable accessibilityRole="button" onPress={()=>setPaging({scope,offset:items.length})} style={button}><Text style={{color:c.primary}}>{t("peopleSearch.more")}</Text></Pressable>:null}</View>}/>
 </SafeAreaView>;
}


