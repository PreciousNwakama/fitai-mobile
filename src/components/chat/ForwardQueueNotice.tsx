import {useEffect,useState} from "react";
import {Pressable,Text,View} from "react-native";
import {useNavigation} from "@react-navigation/native";
import {useTranslation} from "react-i18next";
import {cancelForwardQueue,loadForwardQueues,retryForwardQueue,subscribeForwardQueues,type ForwardQueueBatch} from "../../services/ForwardQueueService";
import {chatT} from "../../utils/chatLocalization";

export function ForwardQueueNotice({owner}:{owner?:string}){
  useTranslation();const navigation=useNavigation<any>();
  const [record,setRecord]=useState<{owner?:string;batches:ForwardQueueBatch[]}>({batches:[]}),[error,setError]=useState(false);
  useEffect(()=>{if(!owner)return;let active=true;const refresh=()=>{void loadForwardQueues(owner).then(batches=>{if(active){setRecord({owner,batches});setError(false);}}).catch(()=>{if(active)setError(true);});};refresh();const off=subscribeForwardQueues(refresh);return()=>{active=false;off();};},[owner]);
  const batches=record.owner===owner?record.batches.filter(batch=>batch.jobs.some(job=>!job.cancelled&&job.confirmed.length<job.ids.length)):[];
  if(!batches.length&&!error)return null;
  const button={minHeight:48,padding:10,justifyContent:"center" as const};
  return <View style={{backgroundColor:"#EEE7FF",borderRadius:18,padding:14,gap:8,marginVertical:12}}><Text accessibilityRole="header" style={{fontWeight:"700",color:"#241A35"}}>{chatT("forwardQueued")}</Text><Text style={{color:"#51475E"}}>{chatT(error?"forwardFailure":"forwardQueuedHelp")}</Text>{error&&owner?<Pressable accessibilityRole="button" style={button} onPress={()=>void loadForwardQueues(owner).then(batches=>{setRecord({owner,batches});setError(false);}).catch(()=>setError(true))}><Text style={{color:"#6D35DB"}}>{chatT("retry")}</Text></Pressable>:null}{batches.map(batch=><View key={batch.id}>{batch.jobs.filter(job=>!job.cancelled&&job.confirmed.length<job.ids.length).map(job=><View key={job.recipient.key}><Text accessibilityLiveRegion="polite" style={{color:"#241A35",fontWeight:"600"}}>{job.recipient.name}</Text>{job.failed?<Text style={{color:"#A32A42"}}>{chatT("forwardPartialFailure")}</Text>:null}{job.threadId?<Pressable accessibilityRole="button" style={button} onPress={()=>navigation.navigate("ChatDetail",{threadId:job.threadId,recipientName:job.recipient.name,recipientUserId:job.recipient.userId,threadType:job.recipient.userId?"private":"group"})}><Text style={{color:"#6D35DB"}}>{chatT("forwardOpenChat")}</Text></Pressable>:null}</View>)}<View style={{flexDirection:"row",flexWrap:"wrap",gap:10}}><Pressable accessibilityRole="button" style={button} onPress={()=>void retryForwardQueue(batch).catch(()=>setError(true))}><Text style={{color:"#6D35DB"}}>{chatT("retry")}</Text></Pressable><Pressable accessibilityRole="button" style={button} onPress={()=>void cancelForwardQueue(batch).catch(()=>setError(true))}><Text style={{color:"#A32A42"}}>{chatT("forwardCancelUnfinished")}</Text></Pressable></View></View>)}</View>;
}
