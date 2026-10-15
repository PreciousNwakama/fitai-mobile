import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder, useAudioRecorderState } from "expo-audio";
import * as FileSystem from "expo-file-system/legacy";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, AppState, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Mic, Pause, Play, Send, Square, Trash2 } from "lucide-react-native";
import { MAX_VOICE_SECONDS, VoiceRecordingSession, type VoiceSnapshot } from "../../data/voiceRecording";
import { canPlayVoice, claimVoicePlayback, claimVoiceRecording, isVoicePlaybackCurrent, ownsVoiceRecording, pauseVoicePlayers, registerVoicePlayer, releaseVoiceRecording } from "../../services/VoiceAudioFocus";
import { chatNumber, chatT } from "../../utils/chatLocalization";
import type { VoiceComposerProps, VoicePlayerProps } from "./ChatVoice";
import { resolveVoiceMediaSource } from "../../services/VoiceMediaSource";

function clock(seconds: number) { return `${chatNumber(Math.floor(seconds/60))}:${chatNumber(Math.floor(seconds%60),{minimumIntegerDigits:2})}`; }
export function NativeVoiceComposer({enabled,onSend,compact,onActiveChange}:VoiceComposerProps) {
  useTranslation();
  const focused = useIsFocused();
  const sessionRef = useRef<VoiceRecordingSession | undefined>(undefined);
  const durationRef = useRef(0);
  const holdX = useRef<number | undefined>(undefined);
  const longPress = useRef(false);
  const touchDown = useRef(false);
  const releaseHold = () => {
    if (!touchDown.current) return;
    touchDown.current = false;
    holdX.current = undefined;
    if (longPress.current) void sessionRef.current?.endHold();
  };
  const [screenReader,setScreenReader] = useState(false);
  useEffect(()=>{let active=true;void AccessibilityInfo.isScreenReaderEnabled().then(value=>{if(active)setScreenReader(value);});const listener=AccessibilityInfo.addEventListener("screenReaderChanged",setScreenReader);return()=>{active=false;listener.remove();};},[]);
  const recorder = useAudioRecorder({...RecordingPresets.HIGH_QUALITY,numberOfChannels:1,bitRate:64000},status=>{const session=sessionRef.current;const phase=session?.getSnapshot().phase;if((status.hasError||status.mediaServicesDidReset)&&(phase==="recording"||phase==="preparing"))void session?.interrupt();else if(status.isFinished&&phase==="recording")void session?.finishRecording();});
  const recorderState = useAudioRecorderState(recorder,200);
  if(recorderState.isRecording&&recorderState.url===recorder.uri)durationRef.current=recorderState.durationMillis/1000;
  const onSendRef = useRef(onSend); onSendRef.current = onSend;
  const [session,setSession] = useState<VoiceRecordingSession>();
  const [snapshot,setSnapshot] = useState<VoiceSnapshot>({phase:"idle"});
  useEffect(()=>{
    const owner={};
    const controller = new VoiceRecordingSession({
      permission:async()=> (await requestRecordingPermissionsAsync()).granted,
      mode:async active=>{if(active)claimVoiceRecording(owner);else if(!ownsVoiceRecording(owner))return;try{await setAudioModeAsync({allowsRecording:active,playsInSilentMode:true,shouldPlayInBackground:false,interruptionMode:"doNotMix"});}finally{if(!active)releaseVoiceRecording(owner);}},
      prepare:async()=>{durationRef.current=0;await recorder.prepareToRecordAsync();},record:()=>recorder.record({forDuration:MAX_VOICE_SECONDS}),
      stop:async()=>{const duration=Math.max(recorder.getStatus().durationMillis/1000,durationRef.current);const uri=recorder.uri;await recorder.stop();const saved=recorder.uri??uri;if(!saved)throw Error("Recording missing");return {uri:saved,duration};},
      valid:async uri=>{const info=await FileSystem.getInfoAsync(uri);return info.exists&&!info.isDirectory&&info.size>0;},
      remove:uri=>FileSystem.deleteAsync(uri,{idempotent:true}),enqueue:clip=>onSendRef.current(clip)
    });
    const unlisten=controller.listen(()=>setSnapshot(controller.getSnapshot()));
    sessionRef.current=controller;setSnapshot(controller.getSnapshot());setSession(controller);
    return ()=>{unlisten();sessionRef.current=undefined;void controller.cancel();};
  },[recorder]);
  useEffect(()=>{
    if(!focused||!enabled)void session?.cancel();
    const subscription=AppState.addEventListener("change",state=>{if(state!=="active")void session?.cancel();});
    return ()=>subscription.remove();
  },[focused,enabled,session]);
  useEffect(()=>{
    if(snapshot.phase==="recording"&&recorderState.url===recorder.uri&&recorderState.durationMillis>=MAX_VOICE_SECONDS*1000)void session?.finishRecording();
    if(snapshot.phase==="recording"&&recorderState.url===recorder.uri&&recorderState.mediaServicesDidReset)void session?.interrupt();
  },[recorderState.durationMillis,recorderState.mediaServicesDidReset,recorderState.url,recorder,snapshot.phase,session]);
  useEffect(()=>{onActiveChange?.(snapshot.phase!=="idle" || Boolean(snapshot.error));},[snapshot.phase,snapshot.error,onActiveChange]);
  const busy=["preparing","stopping","sending"].includes(snapshot.phase);
  const error=snapshot.error?({permission:"voicePermission",record:"voiceRecordError",short:"voiceTooShort",send:"voiceSaveError"} as const)[snapshot.error]:undefined;
  useEffect(()=>{if(error){if(Platform.OS==="ios")AccessibilityInfo.announceForAccessibility(chatT(error));}else if(snapshot.phase==="recording")AccessibilityInfo.announceForAccessibility(chatT("voiceRecording"));else if(snapshot.phase==="preview")AccessibilityInfo.announceForAccessibility(chatT("voiceSend"));},[snapshot.phase,error]);
  return <View pointerEvents="box-none" style={[styles.composer,compact&&{paddingVertical:0,flex:1}]}>
    <View pointerEvents="box-none" style={[styles.row,compact&&{flex:1}]}>
      <Pressable accessibilityRole="button" accessibilityLabel={chatT(snapshot.phase==="recording"?"voiceStop":"voiceRecord")} accessibilityHint={chatT("voiceHoldHint")} accessibilityActions={[{name:"activate",label:chatT(snapshot.phase==="recording"?"voiceStop":"voiceRecord")}]}
        onAccessibilityAction={()=>{ if(snapshot.phase==="idle")void session?.start();else if(snapshot.phase==="recording")void session?.finish(); }}
        accessibilityState={{disabled:!enabled||!session||["stopping","sending","preview"].includes(snapshot.phase)}} disabled={!enabled||!session||["stopping","sending","preview"].includes(snapshot.phase)}
        onPress={()=>{if(!screenReader&&longPress.current)return;const current=sessionRef.current;if(current?.getSnapshot().phase==="idle")void current.start();else if(current?.getSnapshot().phase==="recording")void current.finish();}}
        onPressIn={event=>{longPress.current=false;touchDown.current=true;if(screenReader)return;holdX.current=event.nativeEvent.pageX;}}
        delayLongPress={250}
        onLongPress={()=>{if(screenReader||sessionRef.current?.getSnapshot().phase!=="idle")return;longPress.current=true;void sessionRef.current.beginHold();}}
        onPressMove={event=>{if(holdX.current!==undefined&&holdX.current-event.nativeEvent.pageX>60){holdX.current=undefined;longPress.current=true;void session?.cancel();}}}
        onPressOut={event=>{if(screenReader)return;if(event.nativeEvent.touches?.length===0)releaseHold();}}
        onTouchEnd={()=>{if(!screenReader)releaseHold();}}
        onTouchCancel={()=>{holdX.current=undefined;const active=touchDown.current;touchDown.current=false;if(active&&longPress.current)void sessionRef.current?.cancel();}}
        pressRetentionOffset={{left:110,right:30,top:30,bottom:30}}
        style={[styles.button,compact&&{position:"absolute",bottom:0,right:0}]}><Mic color={snapshot.phase==="recording"?"#BA1A1A":"#6D35DB"} size={20}/>{!compact ? <Text style={styles.label}>{chatT("voiceRecord")}</Text> : null}</Pressable>
      {snapshot.phase!=="idle"||error?<View style={[styles.row,compact&&{position:"absolute",bottom:56,right:0,width:240,padding:12,borderRadius:16,backgroundColor:"#FFFDF9",borderWidth:1,borderColor:"#E7DBFF",zIndex:10}]}>
      {error?<Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{chatT(error)}</Text>:null}
      {snapshot.error==="permission"?<Pressable accessibilityRole="button" accessibilityLabel={chatT("voiceSettings")} style={styles.button} onPress={()=>void Linking.openSettings().catch(()=>undefined)}><Text>{chatT("voiceSettings")}</Text></Pressable>:null}
      {snapshot.phase==="recording"?<><Text accessibilityLiveRegion="none" style={styles.label}>{chatT("voiceRecording")} {clock(recorderState.durationMillis/1000)}</Text><Pressable accessibilityRole="button" accessibilityLabel={chatT("voiceStop")} onPress={()=>void session?.finish()} style={styles.button}><Square color="#BA1A1A" size={18}/><Text>{chatT("voiceStop")}</Text></Pressable></>:null}
      {snapshot.clip&&snapshot.phase==="preview"?<><NativeVoicePlayer uri={snapshot.clip.uri}/><Pressable accessibilityRole="button" accessibilityLabel={chatT("voiceSend")} onPress={()=>{pauseVoicePlayers();void session?.send();}} style={styles.button}><Send color="#6D35DB" size={20}/><Text>{chatT("voiceSend")}</Text></Pressable></>:null}
      {busy?<><ActivityIndicator accessibilityLabel={chatT(snapshot.phase==="sending"?"sending":"voicePreparing")}/><Text accessibilityLiveRegion="polite">{chatT(snapshot.phase==="sending"?"sending":"voicePreparing")}</Text></>:null}
      {snapshot.phase!=="idle"||error?<Pressable accessibilityRole="button" accessibilityLabel={chatT("voiceDiscard")} accessibilityState={{disabled:snapshot.phase==="sending"||snapshot.phase==="stopping"}} disabled={snapshot.phase==="sending"||snapshot.phase==="stopping"} onPress={()=>{pauseVoicePlayers();void session?.cancel();}} style={styles.button}><Trash2 color="#64748B" size={20}/><Text>{chatT("voiceDiscard")}</Text></Pressable>:null}
      </View>:null}
    </View>
  </View>;
}

export function NativeVoicePlayer({uri,mine}:VoicePlayerProps) {
  useTranslation();
  const focused=useIsFocused();
  const player=useAudioPlayer({uri},{updateInterval:250});
  const status=useAudioPlayerStatus(player);
  const [error,setError]=useState(false);
  const alive=useRef(true);
  const focusRef=useRef(focused);focusRef.current=focused;
  const operation=useRef(false);
  useEffect(()=>{alive.current=true;setError(false);const unregister=registerVoicePlayer(()=>player.pause());const subscription=AppState.addEventListener("change",state=>{if(state!=="active")pauseVoicePlayers();});return()=>{alive.current=false;player.pause();unregister();subscription.remove();};},[player,uri]);
  useEffect(()=>{if(!focused)pauseVoicePlayers();},[focused,player]);
  async function toggle(){
    if(operation.current)return;
    operation.current=true;
    try {
      if(status.playing){player.pause();return;}
      if(!canPlayVoice())return;
      const token=claimVoicePlayback();
      await setAudioModeAsync({allowsRecording:false,playsInSilentMode:true,shouldPlayInBackground:false,interruptionMode:"doNotMix"});
      if(!alive.current||!focusRef.current||AppState.currentState!=="active"||!isVoicePlaybackCurrent(token))return;
      if(status.error||error||!status.isLoaded){const source=await resolveVoiceMediaSource(uri);if(!alive.current||!focusRef.current||!isVoicePlaybackCurrent(token))return;player.replace({uri:source});setError(false);}
      if(status.didJustFinish||status.duration>0&&status.currentTime>=status.duration)await player.seekTo(0);
      if(alive.current&&focusRef.current&&isVoicePlaybackCurrent(token))player.play();
    }catch{if(alive.current)setError(true);}finally{operation.current=false;}
  }
  const failed=error||Boolean(status.error);
  useEffect(()=>{if(failed&&Platform.OS==="ios")AccessibilityInfo.announceForAccessibility(chatT("voicePlaybackError"));},[failed]);
  return <View style={styles.player}>
    <Pressable accessibilityRole="button" accessibilityLabel={chatT(failed?"voicePlaybackRetry":status.playing?"voicePause":"voicePlay")} accessibilityState={{busy:status.isBuffering}} onPress={()=>void toggle()} style={styles.button}>{status.playing?<Pause color={mine?"#FFFFFF":"#6D35DB"} size={20}/>:<Play color={mine?"#FFFFFF":"#6D35DB"} size={20}/>}<Text style={[styles.label,mine&&styles.mine]}>{chatT(failed?"voicePlaybackRetry":"voiceMessage")}</Text></Pressable>
    <Text accessibilityLabel={chatT("voiceProgress",{elapsed:clock(status.currentTime),duration:clock(status.duration)})} style={[styles.label,mine&&styles.mine]}>{clock(status.currentTime)} / {clock(status.duration)}</Text>
    {failed?<Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.error,mine&&styles.mine]}>{chatT("voicePlaybackError")}</Text>:null}
  </View>;
}
const styles=StyleSheet.create({composer:{paddingVertical:4},row:{flexDirection:"row",flexWrap:"wrap",alignItems:"center",gap:8},button:{minHeight:48,minWidth:48,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:8,paddingHorizontal:8},label:{color:"#475569",fontSize:13},error:{color:"#BA1A1A",padding:8,fontSize:13},player:{flexDirection:"row",alignItems:"center",flexWrap:"wrap",maxWidth:"100%"},mine:{color:"#FFFFFF"}});
