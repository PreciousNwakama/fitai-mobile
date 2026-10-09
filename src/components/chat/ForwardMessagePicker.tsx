import {useEffect,useMemo,useRef,useState} from "react";
import {ActivityIndicator,Text,TextInput,Pressable,ScrollView,View} from "react-native";
import {useTranslation} from "react-i18next";
import {ChatModal} from "./ChatModal";
import {chatT,chatNumber} from "../../utils/chatLocalization";
import {loadDirectThreads,searchChatDirectory} from "../../services/MessagingService";
import {createForwardBatch,createForwardRunner,loadForwardBatch,discardForwardBatch} from "../../services/ChatForwardingService";
import {mergeForwardRecipients,type ForwardBatch,type ForwardRecipient} from "../../data/chatForwarding";

export function ForwardMessagePicker({userId,threadId,sourceIds,onClose,onComplete}:{userId:string;threadId:string;sourceIds:string[];onClose():void;onComplete():void}){
  useTranslation();
  const [query,setQuery]=useState(""),[recipients,setRecipients]=useState<ForwardRecipient[]>([]),[selected,setSelected]=useState<ForwardRecipient[]>([]);
  const [batch,setBatch]=useState<ForwardBatch>(),[busy,setBusy]=useState(false),[ready,setReady]=useState(false),[cacheError,setCacheError]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(false),[reload,setReload]=useState(0);
  const runner=useMemo(()=>createForwardRunner(userId),[userId]);
  const alive=useRef(true),sending=useRef(false);
  useEffect(()=>{let active=true;setCacheError(false);void loadForwardBatch(userId).then(saved=>{if(active){setBatch(saved);setReady(true);}}).catch(()=>{if(active)setCacheError(true);});return()=>{active=false;};},[userId,reload]);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  useEffect(()=>{
    let active=true;setLoading(true);setError(false);
    const timer=setTimeout(()=>{void Promise.all([loadDirectThreads(userId),searchChatDirectory(query,100)]).then(([threads,contacts])=>{
      if(!active)return;
      setRecipients(mergeForwardRecipients(userId,threadId,query,threads,contacts,chatT("member")));
    }).catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setLoading(false);});},250);
    return()=>{active=false;clearTimeout(timer);};
  },[query,userId,threadId,reload]);
  async function send(){
    if(!ready||sending.current||(!batch&&!selected.length))return;sending.current=true;setBusy(true);setError(false);
    const next=batch??createForwardBatch(userId,threadId,sourceIds,selected);setBatch(next);
    try{await runner.run(next,updated=>{if(alive.current)setBatch(updated);});}
    catch{if(alive.current)setError(true);}
    finally{sending.current=false;if(alive.current)setBusy(false);}
  }
  async function discard(){
    if(sending.current)return;sending.current=true;setBusy(true);
    try{await discardForwardBatch(userId);if(alive.current)onClose();}
    catch{if(alive.current)setError(true);}
    finally{sending.current=false;if(alive.current)setBusy(false);}
  }
  const button={minHeight:48,padding:14,borderRadius:14,backgroundColor:"#F1EDFF"};
  const completed=Boolean(batch?.jobs.every(job=>job.status==="done"));
  return <ChatModal title={chatT("forwardMessages")} visible onRequestClose={()=>{if(!sending.current)(completed?onComplete:onClose)();}} animationType="slide">
    <View style={{flex:1,padding:16,gap:12,backgroundColor:"#FFFDF9"}}>
      {batch?<Text>{chatT("forwardPendingHelp")}</Text>:<TextInput accessibilityLabel={chatT("search")} placeholder={chatT("search")} value={query} onChangeText={setQuery} style={[button,{borderWidth:1,borderColor:"#DED7EF"}]}/>}
      {loading&&!batch?<ActivityIndicator/>:null}
      {error||cacheError?<View><Text accessibilityLiveRegion="polite">{chatT("forwardFailure")}</Text>{!batch?<Pressable accessibilityRole="button" onPress={()=>setReload(value=>value+1)} style={button}><Text>{chatT("retry")}</Text></Pressable>:null}</View>:null}
      <ScrollView contentContainerStyle={{gap:8}} keyboardShouldPersistTaps="handled">
        {batch?batch.jobs.map(job=><View key={job.recipient.key} style={button}><Text style={{fontWeight:"700"}}>{job.recipient.name}</Text><Text accessibilityLiveRegion="polite">{chatT(job.status==="done"?"forwardComplete":job.status==="failed"?"forwardFailure":"sending")} · {chatNumber(job.completed)}/{chatNumber(batch.sourceIds.length)}</Text></View>):recipients.map(recipient=><Pressable key={recipient.key} accessibilityRole="checkbox" accessibilityState={{checked:selected.some(item=>item.key===recipient.key)}} onPress={()=>setSelected(current=>current.some(item=>item.key===recipient.key)?current.filter(item=>item.key!==recipient.key):[...current,recipient])} style={[button,{backgroundColor:selected.some(item=>item.key===recipient.key)?"#DFD0FF":"#F4F1F9"}]}><Text>{selected.some(item=>item.key===recipient.key)?"✓ ":""}{recipient.name}</Text></Pressable>)}
        {!batch&&!loading&&!recipients.length&&!error?<Text>{chatT("noMatches")}</Text>:null}
      </ScrollView>
      {batch&&!completed?<Pressable accessibilityRole="button" disabled={busy} accessibilityState={{disabled:busy}} onPress={()=>void discard()} style={button}><Text>{chatT("cancel")}</Text></Pressable>:null}
      <Pressable accessibilityRole="button" accessibilityState={{disabled:!ready||busy||(!batch&&!selected.length),busy}} disabled={!ready||busy||(!batch&&!selected.length)} onPress={()=>{if(completed)onComplete();else void send();}} style={[button,{backgroundColor:"#6D35DB",opacity:!ready||busy||(!batch&&!selected.length)?.5:1}]}><Text style={{color:"white",fontWeight:"700",textAlign:"center"}}>{chatT(completed?"close":busy?"sending":batch?"retry":"forward")}{!batch?` · ${chatNumber(selected.length)}`:""}</Text></Pressable>
    </View>
  </ChatModal>;
}
