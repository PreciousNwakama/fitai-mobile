import {useNavigation,useRoute,type RouteProp} from "@react-navigation/native";
import type {NativeStackNavigationProp} from "@react-navigation/native-stack";
import {useEffect,useRef,useState} from "react";
import {ActivityIndicator,Pressable,ScrollView,Text} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {useTranslation} from "react-i18next";
import {useAuth} from "../data/auth";
import type {RootStackParamList} from "../navigation";
import {isValidProfileLocator,resolveProfileLocator,savePendingProfileId} from "../services/ProfileLinkService";

export function ProfileLinkScreen(){
 const navigation=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),route=useRoute<RouteProp<RootStackParamList,"ProfileLink">>();
 const {user}=useAuth(),{t}=useTranslation(),locator=route.params?.userId;
 const scope=JSON.stringify([user?.id,locator]),current=useRef(scope);current.current=scope;
 const [retry,setRetry]=useState(0),[state,setState]=useState<{scope:string;id?:string|null;error:boolean}>({scope:"",error:false});
 useEffect(()=>{
   let active=true;setState({scope,error:false});
   if(!isValidProfileLocator(locator)){setState({scope,id:null,error:false});return;}
   void resolveProfileLocator(locator).then(async id=>{
     if(!active||current.current!==scope)return;
     if(id&&!user)await savePendingProfileId(id);
     if(!active||current.current!==scope)return;
     setState({scope,id,error:false});
     if(id&&user)navigation.replace("UserProfile",{userId:id});
   }).catch(()=>{if(active&&current.current===scope)setState({scope,error:true});});
   return()=>{active=false;};
 },[scope,locator,navigation,user?.id,retry]);
 const id=state.scope===scope?state.id:undefined,error=state.scope===scope&&state.error;
 const loading=isValidProfileLocator(locator)&&id===undefined&&!error;
 const signIn=async()=>{
   if(!id)return;
   try{await savePendingProfileId(id);if(current.current===scope)navigation.navigate("Auth",{screen:"SignIn"});}
   catch{if(current.current===scope)setState({scope,id,error:true});}
 };
 const back=()=>navigation.canGoBack()?navigation.goBack():user?navigation.navigate("Main",{screen:"Community"}):navigation.navigate("Auth",{screen:"Welcome"});
 return <SafeAreaView style={{flex:1,backgroundColor:"#F6F3EB"}}><ScrollView contentContainerStyle={{flexGrow:1,justifyContent:"center",padding:24,gap:16}}>
   {loading?<ActivityIndicator color="#6B38D4"/>:null}
   <Text accessibilityRole="header" style={{fontSize:24,fontWeight:"700",color:"#19142B"}}>{t(loading?"peopleSearch.openingProfile":error?"profileCleanup.loadError":id?"peopleSearch.signInProfile":"profileCleanup.unavailable")}</Text>
   {loading?<Text style={{fontSize:16,color:"#665F70"}}>{t("peopleSearch.verifyingProfile")}</Text>:null}
   {error?<Pressable accessibilityRole="button" onPress={()=>setRetry(n=>n+1)} style={{minHeight:48,justifyContent:"center"}}><Text style={{color:"#6B38D4",fontSize:17}}>{t("common.retry")}</Text></Pressable>:id&&!user?<Pressable accessibilityRole="button" onPress={()=>void signIn()} style={{minHeight:48,justifyContent:"center"}}><Text style={{color:"#6B38D4",fontSize:17}}>{t("auth.signIn")}</Text></Pressable>:null}
   <Pressable accessibilityRole="button" onPress={back} style={{minHeight:48,justifyContent:"center"}}><Text style={{color:"#6B38D4",fontSize:17}}>{t("common.back")}</Text></Pressable>
 </ScrollView></SafeAreaView>;
}
