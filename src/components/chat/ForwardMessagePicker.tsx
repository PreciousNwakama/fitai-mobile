import {useEffect,useRef,useState} from "react";
import {ActivityIndicator,Text,TextInput,Pressable,ScrollView,View} from "react-native";
import {useTranslation} from "react-i18next";
import {useNavigation} from "@react-navigation/native";
import {Check} from "lucide-react-native";
import {ChatModal} from "./ChatModal";
import {ProfileAvatar} from "../ProfileAvatar";
import {chatT,chatNumber} from "../../utils/chatLocalization";
import {loadDirectThreads,searchChatDirectory} from "../../services/MessagingService";
import {createForwardQueue,submitForwardQueue,type ForwardQueueBatch} from "../../services/ForwardQueueService";
import {mergeForwardRecipients,type ForwardRecipient} from "../../data/chatForwarding";

export function ForwardMessagePicker({userId,threadId,sourceIds,onClose,onComplete}:{userId:string;threadId:string;sourceIds:string[];onClose():void;onComplete():void}){
  useTranslation();const navigation=useNavigation<any>();
  const [query,setQuery]=useState(""),[recipients,setRecipients]=useState<ForwardRecipient[]>([]),[selected,setSelected]=useState<ForwardRecipient[]>([]);
  const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(false),[reload,setReload]=useState(0);
  const attempt=useRef<ForwardQueueBatch|undefined>(undefined),sending=useRef(false),alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  useEffect(()=>{
    let active=true;setLoading(true);setError(false);
    const timer=setTimeout(()=>{void Promise.all([loadDirectThreads(userId),searchChatDirectory(query,100)]).then(([threads,contacts])=>{
      if(active)setRecipients(mergeForwardRecipients(userId,threadId,query,threads,contacts,chatT("member")));
    }).catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setLoading(false);});},250);
    return()=>{active=false;clearTimeout(timer);};
  },[query,userId,threadId,reload]);
  async function send(){
    if(sending.current||!selected.length)return;sending.current=true;setBusy(true);setError(false);
    const batch=attempt.current??createForwardQueue(userId,threadId,sourceIds,selected);attempt.current=batch;
    try{
      await submitForwardQueue(batch);
      if(!alive.current)return;
      onComplete();
      const job=batch.jobs.length===1?batch.jobs[0]:undefined;
      if(job?.threadId)navigation.navigate("ChatDetail",{threadId:job.threadId,recipientName:job.recipient.name,recipientUserId:job.recipient.userId,threadType:job.recipient.userId?"private":"group"});
      else navigation.navigate("DirectMessages");
    }catch{if(alive.current)setError(true);}
    finally{sending.current=false;if(alive.current)setBusy(false);}
  }
  const button={minHeight:48,padding:14,borderRadius:16,backgroundColor:"#F1EDFF"};
  return <ChatModal title={chatT("forwardMessages")} visible onRequestClose={onClose} animationType="slide">
    <View style={{flex:1,padding:16,gap:12,backgroundColor:"#FFFDF9"}}>
      <Text style={{color:"#51475E"}}>{chatT("forwardDestinationHelp")}</Text>
      <TextInput accessibilityLabel={chatT("search")} placeholder={chatT("search")} placeholderTextColor="#746B80" value={query} editable={!busy&&!attempt.current} onChangeText={setQuery} style={[button,{color:"#241A35",borderWidth:1,borderColor:"#DED7EF"}]}/>
      {loading?<ActivityIndicator accessibilityLabel={chatT("loading")}/>:null}
      {error?<View><Text accessibilityLiveRegion="polite" style={{color:"#A32A42"}}>{chatT("forwardFailure")}</Text><Pressable accessibilityRole="button" onPress={()=>setReload(value=>value+1)} style={button}><Text>{chatT("retry")}</Text></Pressable></View>:null}
      <ScrollView contentContainerStyle={{gap:8,paddingBottom:12}} keyboardShouldPersistTaps="handled">
        {recipients.map(recipient=>{const checked=selected.some(item=>item.key===recipient.key);return <Pressable key={recipient.key} accessibilityRole="checkbox" accessibilityLabel={recipient.name} accessibilityState={{checked,disabled:busy||Boolean(attempt.current)}} disabled={busy||Boolean(attempt.current)} onPress={()=>setSelected(current=>checked?current.filter(item=>item.key!==recipient.key):[...current,recipient])} style={[button,{flexDirection:"row",alignItems:"center",gap:12,backgroundColor:checked?"#DFD0FF":"#F4F1F9",borderWidth:1,borderColor:checked?"#6D35DB":"#E8E1EB"}]}><ProfileAvatar name={recipient.name} uri={recipient.avatarUrl} size={42}/><Text style={{flex:1,fontWeight:"600",color:"#241A35"}}>{recipient.name}</Text>{checked?<Check color="#6D35DB" size={22}/>:null}</Pressable>;})}
        {!loading&&!recipients.length&&!error?<Text>{chatT("noMatches")}</Text>:null}
      </ScrollView>
      <Pressable accessibilityRole="button" accessibilityState={{disabled:busy||!selected.length,busy}} disabled={busy||!selected.length} onPress={()=>void send()} style={[button,{backgroundColor:"#6D35DB",opacity:busy||!selected.length?.5:1}]}>{busy?<ActivityIndicator color="white"/>:<Text style={{color:"white",fontWeight:"700",textAlign:"center"}}>{chatT("forward")} ({chatNumber(selected.length)})</Text>}</Pressable>
    </View>
  </ChatModal>;
}
