import {useEffect,useState} from "react";
import {AppState,Text,View} from "react-native";
import {useTranslation} from "react-i18next";
import {getStoryReplyContext} from "../../services/StoryEngagementService";
import {chatT} from "../../utils/chatLocalization";

export function StoryReplyQuote({owner,messageId,pending}:{owner:string;messageId:string;pending?:boolean}){
 useTranslation();const[state,setState]=useState<{available:boolean;mediaType?:"image"|"video"}>();
 useEffect(()=>{
  if(pending){setState(undefined);return;}
  let active=true,timer:ReturnType<typeof setTimeout>|undefined;
  const refresh=()=>{void getStoryReplyContext(owner,messageId).then(next=>{if(!active)return;clearTimeout(timer);setState(next);if(next.available&&next.expiresAt)timer=setTimeout(()=>{if(active)setState({available:false});},Math.max(0,Date.parse(next.expiresAt)-Date.now()));}).catch(()=>{if(active)setState(undefined);});};
  refresh();const app=AppState.addEventListener("change",value=>{if(value==="active")refresh();});
  return()=>{active=false;clearTimeout(timer);app.remove();};
 },[owner,messageId,pending]);
 return <View style={{borderLeftWidth:3,borderLeftColor:"#BFA5F2",borderRadius:8,padding:10,marginBottom:6,backgroundColor:"#EEE7FF"}}><Text style={{color:"#4C356B",fontWeight:"700"}}>{chatT("storyReplyReference")}</Text>{state?<Text style={{color:"#655873"}}>{chatT(state.available?state.mediaType==="video"?"storyVideoReference":"storyPhotoReference":"storyUnavailable")}</Text>:null}</View>;
}
