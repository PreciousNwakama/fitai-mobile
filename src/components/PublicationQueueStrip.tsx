import {ChannelPostMedia} from "./ChannelPostMedia";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {useState,useEffect} from 'react';
import {View,Text,Pressable,Modal,ScrollView,Image} from 'react-native';
import {useTranslation} from 'react-i18next';
import {useAuth} from '../data/auth';
import {publicationSnapshot,subscribePublications,retryPublication,cancelPublication,dismissPublication,type PublicationJob} from '../services/PublicationQueueService';
export function PublicationQueueStrip({channelId}:{channelId?:string}){
 const insets=useSafeAreaInsets();
 const {user}=useAuth(),{t}=useTranslation();const [revision,setRevision]=useState(0),[open,setOpen]=useState(false),[error,setError]=useState(false);
 useEffect(()=>subscribePublications(()=>setRevision(n=>n+1)),[]);
 const jobs=publicationSnapshot().filter(j=>j.owner===user?.id&&(!channelId||(j.payload.kind==='channel'&&j.payload.channelId===channelId)));
 if(!jobs.length)return null;
 const current=jobs.find(j=>!['sent','cancelled'].includes(j.stage))??jobs[jobs.length-1];
 const label=(j:PublicationJob)=>t(`publicationQueue.${j.stage}`);
 const action=(fn:()=>Promise<void>)=>{setError(false);void fn().catch(()=>setError(true));};
 return <View style={{backgroundColor:'#EEE7FF',padding:10,gap:6}}>
  <Pressable accessibilityRole="button" onPress={()=>setOpen(true)} style={{minHeight:44,justifyContent:'center'}}><Text accessibilityLiveRegion="polite" style={{color:'#45227F'}}>{label(current)} · {Math.round(current.progress*100)}% · {jobs.length}</Text></Pressable>
  <View accessibilityRole="progressbar" accessibilityValue={{min:0,max:100,now:Math.round(current.progress*100)}} style={{height:4,backgroundColor:'#D8C9EE'}}><View style={{height:4,width:`${current.progress*100}%`,backgroundColor:'#6B38D4'}}/></View>
  <Modal visible={open} animationType="slide" onRequestClose={()=>setOpen(false)} presentationStyle="pageSheet"><ScrollView contentContainerStyle={{padding:24,paddingTop:Math.max(24,insets.top+20),paddingBottom:Math.max(24,insets.bottom+20),gap:20,backgroundColor:'#F5F0EB'}}>
   <Pressable accessibilityRole="button" onPress={()=>setOpen(false)} style={{minHeight:48}}><Text>{t('common.close')}</Text></Pressable>
   {error?<Text>{t('chatUi.tryAgain')}</Text>:null}
   {jobs.map(job=>{const payload=job.payload;const caption=payload.kind==='hub'?payload.input.body:payload.kind==='channel'?payload.draft.content:payload.caption;const media=payload.kind==='hub'?(payload.input.imageUris??[]).map((uri,i)=>({uri,type:payload.input.mediaTypes?.[i]??payload.input.mediaType})):payload.kind==='channel'?payload.draft.media??[]:payload.uri?[{uri:payload.uri,type:payload.mediaType}]:[];
    return <View key={job.id} style={{padding:16,backgroundColor:'#FFF',borderRadius:20,gap:12}}><Text>{label(job)}</Text><Text selectable>{caption}</Text>
     {media.length?<ChannelPostMedia id={job.id} items={media.map(item=>({uri:item.uri,type:item.type??(/\.(mp4|mov|m4v)$/i.test(item.uri)?"video":"image")}))}/>:null}
     {job.stage==='sent'?<Pressable accessibilityRole="button" onPress={()=>action(()=>dismissPublication(job.id))} style={{minHeight:48}}><Text>{t('common.close')}</Text></Pressable>:null}
     {job.failure?<Text>{t('chatUi.tryAgain')} ({job.failure})</Text>:null}
     {['failed','cancelled'].includes(job.stage)?<Pressable accessibilityRole="button" onPress={()=>action(()=>retryPublication(job.id))} style={{minHeight:48}}><Text>{t('common.retry')}</Text></Pressable>:null}
     {!['publishing','sent','cancelled'].includes(job.stage)?<Pressable accessibilityRole="button" onPress={()=>action(()=>cancelPublication(job.id))} style={{minHeight:48}}><Text>{t('common.cancel')}</Text></Pressable>:null}
    </View>;})}
  </ScrollView></Modal>
 </View>;
}
