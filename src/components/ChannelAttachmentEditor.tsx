import {useEffect,useState} from 'react';
import {Image,Keyboard,Modal,Pressable,ScrollView,Text,View,useWindowDimensions} from 'react-native';
import {MoreHorizontal} from 'lucide-react-native';
import {useSafeAreaInsets,SafeAreaView} from 'react-native-safe-area-context';
import {useTranslation} from 'react-i18next';
import type {ChannelDraftMedia} from '../services/ChannelPublicationService';
import {VideoThumbnailPreview} from './VideoThumbnailPreview';
import {ChannelPostMedia} from './ChannelPostMedia';

export function ChannelAttachmentEditor({media,disabled,onChange}:{media:ChannelDraftMedia[];disabled:boolean;onChange:(media:ChannelDraftMedia[])=>void}){
 const {t}=useTranslation(),insets=useSafeAreaInsets(),{width}=useWindowDimensions();
 const [selectedId,setSelectedId]=useState<string>(),[previewId,setPreviewId]=useState<string>();
 const selected=media.find(item=>item.id===selectedId),index=media.findIndex(item=>item.id===selectedId),preview=media.find(item=>item.id===previewId);
 useEffect(()=>{if(disabled)setSelectedId(undefined);},[disabled]);
 const columns=width<480?2:3,tileWidth=Math.max(110,(width-36-12*(columns-1))/columns);
 function act(action:'preview'|'remove'|'earlier'|'later'){
  if(!selected||disabled)return;
  setSelectedId(undefined);
  if(action==='preview'){setPreviewId(selected.id);return;}
  if(action==='remove'){onChange(media.filter(item=>item.id!==selected.id));return;}
  const target=index+(action==='earlier'?-1:1);if(target<0||target>=media.length)return;
  const next=[...media];[next[index],next[target]]=[next[target],next[index]];onChange(next);
 }
 return <View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>
  {media.map((item,i)=><View key={item.id} style={{width:tileWidth,gap:4}}>
   <View style={{height:130,borderRadius:16,overflow:'hidden',backgroundColor:'#EEE7FF'}}>{item.type==='image'?<Image source={{uri:item.uri}} style={{width:'100%',height:'100%'}}/>:<VideoThumbnailPreview uri={item.uri} style={{width:'100%',height:'100%'}}/>}</View>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={{color:'#34254A'}}>{i+1}</Text><Pressable accessibilityRole="button" accessibilityLabel={t('channelComposer.attachmentOptions',{number:i+1})} accessibilityState={{disabled,expanded:selectedId===item.id}} disabled={disabled} onPress={()=>{Keyboard.dismiss();setSelectedId(item.id);}} style={{minWidth:48,minHeight:48,alignItems:'center',justifyContent:'center',borderRadius:16,backgroundColor:'#EEE7FF',opacity:disabled?.45:1}}><MoreHorizontal size={24} color="#6B38D4"/></Pressable></View>
  </View>)}
  <Modal transparent visible={!!selected&&!disabled} animationType="slide" onRequestClose={()=>setSelectedId(undefined)}>
   <View style={{flex:1,backgroundColor:'rgba(20,12,30,.35)',justifyContent:'flex-end'}}><Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={()=>setSelectedId(undefined)} style={{flex:1}}/>
    <View style={{backgroundColor:'#F5F0EB',borderTopLeftRadius:28,borderTopRightRadius:28,padding:20,paddingBottom:Math.max(24,insets.bottom+16),maxHeight:'80%'}}><ScrollView keyboardShouldPersistTaps="handled">
     <Text style={{fontWeight:'700',color:'#34254A',marginBottom:12}}>{t('channelComposer.attachmentOptions',{number:index+1})}</Text>
     {(['preview','remove','earlier','later'] as const).map(action=>{const unavailable=disabled||(action==='earlier'&&index===0)||(action==='later'&&index===media.length-1);return <Pressable key={action} accessibilityRole="button" accessibilityState={{disabled:unavailable}} disabled={unavailable} onPress={()=>act(action)} style={{minHeight:52,paddingVertical:12,justifyContent:'center',opacity:unavailable?.4:1}}><Text style={{color:action==='remove'?'#A53854':'#6030AE',fontSize:17}}>{t(`channelComposer.${action}`)}</Text></Pressable>;})}
     <Pressable accessibilityRole="button" onPress={()=>setSelectedId(undefined)} style={{minHeight:52,justifyContent:'center'}}><Text style={{color:'#6030AE'}}>{t('common.close')}</Text></Pressable>
    </ScrollView></View>
   </View>
  </Modal>
  <Modal visible={!!preview} animationType="slide" onRequestClose={()=>setPreviewId(undefined)}><SafeAreaView style={{flex:1,backgroundColor:'#F5F0EB'}}><Pressable accessibilityRole="button" onPress={()=>setPreviewId(undefined)} style={{padding:18,minHeight:52}}><Text style={{color:'#6030AE'}}>{t('common.close')}</Text></Pressable><ScrollView contentContainerStyle={{padding:18,paddingBottom:Math.max(24,insets.bottom+16)}}>{preview?<ChannelPostMedia key={preview.id} id={preview.id} items={[{uri:preview.uri,type:preview.type}]} play/>:null}</ScrollView></SafeAreaView></Modal>
 </View>;
}
