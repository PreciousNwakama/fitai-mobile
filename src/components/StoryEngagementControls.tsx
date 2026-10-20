import AsyncStorage from "@react-native-async-storage/async-storage";
import {useEffect,useRef,useState} from "react";
import {ActivityIndicator,AppState,Keyboard,Pressable,Text,TextInput,View} from "react-native";
import {Heart,Send} from "lucide-react-native";
import {useTranslation} from "react-i18next";
import {useAuth} from "../data/auth";
import {getStoryEngagement,resolveStoryReply,setStoryLike,type StoryEngagement} from "../services/StoryEngagementService";
import {getChatQueue} from "../services/ChatQueueService";
import {createMessageId,isUuid} from "../services/MessagingService";
import {CommentLikeIntents} from "../utils/commentLikes";
import {chatT} from "../utils/chatLocalization";

type Draft={text:string;id:string;threadId?:string;queued?:boolean};
type Props={storyId:string;onActivity:(active:boolean)=>void};
export function StoryEngagementControls(props:Props){const{user}=useAuth();return user?<StoryInteractionForm key={`${user.id}:${props.storyId}`} owner={user.id} {...props}/>:null;}
function StoryInteractionForm({owner,storyId,onActivity}:Props&{owner:string}){
 useTranslation();
 const key=`peefit:story-reply:v1:${owner}:${storyId}`;
 const [state,setState]=useState<StoryEngagement>(),[available,setAvailable]=useState(true),[error,setError]=useState(false),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[focused,setFocused]=useState(false);
 const [draft,setDraft]=useState<Draft>(()=>({text:"",id:createMessageId()}));
 const current=useRef(draft),alive=useRef(true),lock=useRef(false),writing=useRef(Promise.resolve()),[,redraw]=useState(0);
 const intents=useRef<CommentLikeIntents|null>(null);
 if(!intents.current)intents.current=new CommentLikeIntents(()=>{if(alive.current)redraw(n=>n+1);},()=>{if(alive.current)setError(true);});
 const activity=useRef(onActivity);activity.current=onActivity;
 function update(next:Draft){current.current=next;if(alive.current)setDraft(next);writing.current=writing.current.catch(()=>undefined).then(()=>AsyncStorage.setItem(key,JSON.stringify(next)));void writing.current.catch(()=>{if(alive.current)setError(true);});}
 function confirm(id:string){if(!alive.current||current.current.id!==id)return;update({text:"",id:createMessageId()});setError(false);}
 async function refresh(){try{const next=await getStoryEngagement(owner,storyId);if(alive.current){setState(next);setAvailable(Date.parse(next.expiresAt)>Date.now());setError(false);}}catch{if(alive.current)setError(true);}}
 async function hydrate(){try{const raw=await AsyncStorage.getItem(key),saved=raw?JSON.parse(raw):undefined;if(saved){if(typeof saved.text!=="string"||saved.text.length>10000||!isUuid(saved.id)||saved.threadId&&!isUuid(saved.threadId))throw Error("Invalid reply draft");if(alive.current){current.current=saved;setDraft(saved);}}if(alive.current)setReady(true);}catch{if(alive.current)setError(true);}}
 useEffect(()=>{alive.current=true;void refresh();void hydrate();const app=AppState.addEventListener("change",value=>{if(value==="active")void refresh();});const show=Keyboard.addListener("keyboardDidShow",()=>setFocused(true)),hide=Keyboard.addListener("keyboardDidHide",()=>setFocused(false));const poll=setInterval(()=>{if(AppState.currentState==="active")void refresh();},15000);return()=>{alive.current=false;app.remove();show.remove();hide.remove();clearInterval(poll);activity.current(false);};},[owner,storyId]);
 useEffect(()=>{activity.current(focused||Boolean(draft.text.trim())||busy);},[focused,draft.text,busy]);
 useEffect(()=>{if(!state)return;const timer=setTimeout(()=>setAvailable(false),Math.max(0,Date.parse(state.expiresAt)-Date.now()));return()=>clearTimeout(timer);},[state?.expiresAt]);
 useEffect(()=>{
   const thread=draft.threadId,id=draft.id;if(!thread||!draft.queued)return;
   const entry=getChatQueue(thread,owner);
   const check=()=>{if(entry.controller.getSnapshot().messages.some(message=>message.id===id))confirm(id);};
   const off=entry.controller.listen(check);void entry.ready.then(check).catch(()=>undefined);return()=>{off();};
 },[draft.threadId,draft.id,draft.queued,owner]);
 async function send(){
   if(lock.current||!ready||!current.current.text.trim()||!available)return;
   lock.current=true;setBusy(true);setError(false);const pending={...current.current};
   try{
     if(!pending.threadId){const destination=await resolveStoryReply(owner,storyId);pending.threadId=destination.threadId;}
     update(pending);await writing.current;
     const entry=getChatQueue(pending.threadId,owner);await entry.ready;
     await entry.controller.enqueue({clientMessageId:pending.id,threadId:pending.threadId,senderId:owner,content:pending.text.trim(),storyReplyId:storyId});
     if(alive.current&&current.current.id===pending.id){update({...pending,queued:true});await writing.current;}
     await entry.controller.retryPending();
     if(entry.controller.getSnapshot().messages.some(message=>message.id===pending.id))confirm(pending.id);
     else if(alive.current)setError(true);
   }catch{if(alive.current)setError(true);}finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 async function discard(){
   if(lock.current||!draft.threadId)return;
   try{const entry=getChatQueue(draft.threadId,owner);await entry.ready;if(await entry.controller.discard(draft.id))update({text:draft.text,id:createMessageId()});else setError(true);}catch{setError(true);}
 }
 const mine=state?.ownerId===owner;
 const liked=state?Boolean(intents.current.merge([{id:storyId,liked:state.liked}])[0].liked):false;
 const control={minWidth:48,minHeight:48,padding:10,alignItems:"center" as const,justifyContent:"center" as const};
 return <View style={{paddingHorizontal:16,paddingTop:8,gap:6}}>
  {error?<View><Text accessibilityLiveRegion="polite" style={{color:"#FFD5DD"}}>{chatT(draft.queued?"storyReplyQueued":"storyInteractionError")}</Text><Pressable accessibilityRole="button" style={control} onPress={()=>{void refresh();if(!ready)void hydrate();}}><Text style={{color:"#fff"}}>{chatT("retry")}</Text></Pressable></View>:null}
  {mine?<Text style={{color:"#fff",textAlign:"center"}}>{chatT("storyLikes",{count:state.count??0})}</Text>:<View style={{flexDirection:"row",alignItems:"center",gap:8}}>
   <TextInput accessibilityLabel={chatT("storyReplyPlaceholder")} placeholder={chatT("storyReplyPlaceholder")} placeholderTextColor="#DDD5E8" value={draft.text} editable={ready&&Boolean(state)&&available&&!busy&&!draft.queued} maxLength={10000} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} onChangeText={text=>update({text,id:createMessageId()})} style={{flex:1,minHeight:48,maxHeight:110,borderWidth:1,borderColor:"#A69AB6",borderRadius:22,paddingHorizontal:14,paddingVertical:10,color:"#fff",fontSize:14}} multiline/>
   <Pressable accessibilityRole="button" accessibilityLabel={chatT(liked?"storyUnlike":"storyLike")} accessibilityState={{selected:liked,disabled:!state||!available}} disabled={!state||!available} style={control} onPress={()=>{if(!state)return;setError(false);intents.current!.request({id:storyId,liked:state.liked},!liked,async(_id,desired)=>{const next=await setStoryLike(owner,storyId,desired);if(alive.current)setState(next);});}}><Heart size={25} color={liked?"#FB7185":"#fff"} fill={liked?"#FB7185":"transparent"}/></Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel={chatT("storySendReply")} accessibilityState={{busy,disabled:busy||!ready||!state||!available||!draft.text.trim()}} disabled={busy||!ready||!state||!available||!draft.text.trim()} style={control} onPress={()=>void send()}>{busy?<ActivityIndicator color="#fff"/>:<Send size={23} color="#fff"/>}</Pressable>
  </View>}
  {draft.queued?<Pressable accessibilityRole="button" style={control} disabled={busy} onPress={()=>void discard()}><Text style={{color:"#fff"}}>{chatT("discardPending")}</Text></Pressable>:null}
  {!available?<Text style={{color:"#DDD5E8"}}>{chatT("storyUnavailable")}</Text>:null}
 </View>;
}
