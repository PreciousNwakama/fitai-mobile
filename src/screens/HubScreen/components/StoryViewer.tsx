import {StoryEngagementControls} from "../../../components/StoryEngagementControls";
import { ProfileAvatar } from "../../../components/ProfileAvatar";
import { useEvent, useEventListener } from "expo";
import { VideoView, useVideoPlayer } from "expo-video";
import { ChevronLeft, ChevronRight, Pause, Play, RefreshCw, Volume2, VolumeX, X } from "lucide-react-native";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ActivityIndicator, AppState, Image, KeyboardAvoidingView, Platform, Modal, PanResponder, Pressable, Text, View } from "react-native";
import type { StoryGroup } from "./StoriesRail";
import type { HubStory } from "../hooks/useHubData";
import { styles } from "../styles";
import { getCommunityMediaSignedUrl } from "../../../data/community";
import { chatT, chatTime } from "../../../utils/chatLocalization";
import { StoryPhotoClock, storyReleaseAction, storyVideoProgress } from "../../../utils/storyPlayback";

type StoryViewerProps = { groups: StoryGroup[]; initialGroupIndex: number; onClose: () => void; onViewed: (storyId: string) => void; onProfile?: (userId: string) => void; onPost?: (postId: string) => void };

export function StoryViewer({ groups, initialGroupIndex, onClose, onViewed, onProfile, onPost }: StoryViewerProps) {
  const [groupIndex, setGroupIndex] = useState(initialGroupIndex), [storyIndex, setStoryIndex] = useState(0);
  const group = groups[groupIndex], story = group?.stories[storyIndex];
  const advanced = useRef(false);
  useEffect(() => { setGroupIndex(initialGroupIndex); setStoryIndex(0); }, [initialGroupIndex]);
  useEffect(() => { advanced.current = false; }, [story?.id]);
  useEffect(() => { if (story) onViewed(story.id); }, [story?.id, onViewed]);
  const navigate = (forward: boolean) => {
    if (!group || advanced.current) return;
    advanced.current = true;
    if (forward) {
      if (storyIndex < group.stories.length - 1) setStoryIndex(storyIndex + 1);
      else if (groupIndex < groups.length - 1) { setGroupIndex(groupIndex + 1); setStoryIndex(0); }
      else onClose();
    } else if (storyIndex > 0) setStoryIndex(storyIndex - 1);
    else if (groupIndex > 0) { setGroupIndex(groupIndex - 1); setStoryIndex(groups[groupIndex - 1].stories.length - 1); }
    else onClose();
  };
  if (!group || !story) return null;
  return <Modal visible transparent animationType="fade" onRequestClose={onClose}><StoryFrame key={story.id} group={group} story={story} storyIndex={storyIndex} onClose={onClose} onPrevious={() => navigate(false)} onNext={() => navigate(true)} onProfile={onProfile} onPost={onPost} /></Modal>;
}

function StoryFrame({ group, story, storyIndex, onClose, onPrevious, onNext, onProfile, onPost }: { group: StoryGroup; story: HubStory; storyIndex: number; onClose: () => void; onPrevious: () => void; onNext: () => void; onProfile?: (id: string) => void; onPost?: (id: string) => void }) {
  useTranslation();
  const insets = useSafeAreaInsets();
  const active=useRef(true);
  useLayoutEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  const [uri, setUri] = useState(story.mediaStoragePath ? "" : story.uri);
  const [error, setError] = useState(false), [loaded, setLoaded] = useState(false), [retry, setRetry] = useState(0);
  const [held, setHeld] = useState(false), [manualPause, setManualPause] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState === "active"), [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [replyActive,setReplyActive]=useState(false);
  const paused = held || manualPause || !foreground || replyActive;
  const pausedRef = useRef(paused); pausedRef.current = paused;
  const nextRef = useRef(onNext); nextRef.current = onNext;
  const clock = useRef(new StoryPhotoClock()), finished = useRef(false);
  const callbacks = useRef({ onPrevious, onNext }); callbacks.current = { onPrevious, onNext };
  const gesture = useRef({ started: 0, width: 1 });
  const complete = () => { if (active.current && !pausedRef.current && !finished.current) { finished.current = true; nextRef.current(); } };
  useEffect(() => {
    const sub = AppState.addEventListener("change", state => { if (state !== "active") clock.current.update(performance.now(), false); pausedRef.current = state !== "active" || held || manualPause || replyActive; setForeground(state === "active"); });
    return () => sub.remove();
  }, [held, manualPause, replyActive]);
  useEffect(() => {
    let active = true;
    setError(false); setLoaded(false);
    if (story.mediaStoragePath) {
      setUri("");
      void getCommunityMediaSignedUrl(story.mediaStoragePath).then(value => { if (active) setUri(value); }).catch(() => { if (active) setError(true); });
    }
    return () => { active = false; };
  }, [retry, story.mediaStoragePath]);
  useEffect(() => {
    if (story.mediaType !== "image") return;
    const running = !paused && loaded && !error;
    const tick = () => { if(!active.current)return;const value = clock.current.update(performance.now(), running); setProgress(value); if (value >= 1) complete(); };
    tick(); const interval = setInterval(tick, 50);
    return () => { clearInterval(interval); clock.current.update(performance.now(), false); };
  }, [paused, loaded, error, story.mediaType]);
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { if(!active.current)return;gesture.current.started = performance.now(); clock.current.update(performance.now(), false); pausedRef.current = true; setHeld(true); },
    onPanResponderRelease: (event, motion) => {
      if(!active.current)return;setHeld(false);
      const action = storyReleaseAction(performance.now() - gesture.current.started, motion.dx, motion.dy, event.nativeEvent.locationX, gesture.current.width);
      if (action === "next") callbacks.current.onNext(); else if (action === "previous") callbacks.current.onPrevious();
    },
    onPanResponderTerminate: () => setHeld(false), onPanResponderTerminationRequest: () => true
  }), []);
  return <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.storyViewer, { paddingTop: Math.max(16, insets.top + 8), paddingBottom: Math.max(16, insets.bottom + 8) }]}>
    <View style={styles.storyProgressRow}>{group.stories.map((item, index) => <View key={item.id} style={styles.storyProgressTrack}><View style={[styles.storyProgressFill, { backgroundColor: "#fff", width: `${index < storyIndex ? 100 : index === storyIndex ? progress * 100 : 0}%` }]} /></View>)}</View>
    <View style={styles.storyViewerHeader}>
      <Pressable accessibilityRole="button" accessibilityLabel={group.userName} onPress={() => onProfile?.(group.userId)} style={styles.storyViewerIdentity}><View style={styles.storyViewerAvatar}><ProfileAvatar uri={group.avatar} name={group.userName} size={34}/></View><View><Text style={styles.storyViewerName}>{group.userName}</Text><Text style={styles.storyViewerTime}>Peefit · {chatTime(new Date(story.createdAt))}</Text></View></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={chatT("storyClose")} onPress={onClose} style={styles.storyViewerClose}><X color="#fff" size={22} /></Pressable>
    </View>
    <View style={styles.storyViewerMedia}>
      {story.mediaType === "image" ? uri ? <Image key={`${uri}:${retry}`} source={{ uri }} style={styles.storyViewerImage} resizeMode="contain" onLoadStart={() => setLoaded(false)} onLoad={() => setLoaded(true)} onError={() => { setLoaded(false); setError(true); }} /> : null : uri ? <VideoStoryPlayer key={`${uri}:${retry}`} uri={uri} paused={paused || error} muted={muted} onProgress={setProgress} onFinished={complete} onError={() => setError(true)} /> : null}
      <View {...responder.panHandlers} accessible={false} onLayout={event => { gesture.current.width = event.nativeEvent.layout.width; }} style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0 }} />
      {(!uri || (story.mediaType === "image" && !loaded)) && !error ? <View pointerEvents="none" style={styles.storyVideoState}><ActivityIndicator color="#fff" /><Text style={styles.storyVideoStatusText}>{chatT("storyLoading")}</Text></View> : null}
      {error ? <View style={styles.storyVideoState}><Text style={styles.storyVideoError}>{chatT("storyPlaybackError")}</Text><Pressable accessibilityRole="button" accessibilityLabel={chatT("storyRetry")} onPress={() => setRetry(value => value + 1)} style={styles.storyVideoRetry}><RefreshCw color="#fff" size={17} /><Text style={styles.storyVideoRetryText}>{chatT("storyRetry")}</Text></Pressable></View> : null}
    </View>
    <View style={{ flexDirection: "row", justifyContent: "space-evenly", padding: 8 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={chatT("storyPrevious")} onPress={onPrevious} style={styles.storyViewerClose}><ChevronLeft color="#fff" /></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={chatT(manualPause ? "storyResume" : "storyPause")} accessibilityState={{ selected: manualPause }} onPress={() => setManualPause(value => !value)} style={styles.storyViewerClose}>{manualPause ? <Play color="#fff" /> : <Pause color="#fff" />}</Pressable>
      {story.mediaType === "video" ? <Pressable accessibilityRole="button" accessibilityLabel={chatT(muted ? "storyUnmute" : "storyMute")} onPress={() => setMuted(value => !value)} style={styles.storyViewerClose}>{muted ? <VolumeX color="#fff" /> : <Volume2 color="#fff" />}</Pressable> : null}
      <Pressable accessibilityRole="button" accessibilityLabel={chatT("storyNext")} onPress={onNext} style={styles.storyViewerClose}><ChevronRight color="#fff" /></Pressable>
    </View>
    {story.sharedPost ? <Pressable accessibilityRole="button" accessibilityLabel={chatT("storyViewPost")} onPress={() => onPost?.(story.sharedPost!.id)} style={styles.storyCaption}><Text style={styles.storyCaptionText}>{story.sharedPost.author} · {chatT("storyViewPost")}</Text></Pressable> : null}
    {story.caption && !((story.sharedPostId || story.sharedPost) && story.caption.trim() === "Shared a post") ? <View {...responder.panHandlers} accessible={false} style={styles.storyCaption}><Text style={styles.storyCaptionText}>{story.caption}</Text></View> : null}
    <StoryEngagementControls storyId={story.id} onActivity={setReplyActive}/>
  </KeyboardAvoidingView>;
}

function VideoStoryPlayer({ uri, paused, muted, onProgress, onFinished, onError }: { uri: string; paused: boolean; muted: boolean; onProgress: (value: number) => void; onFinished: () => void; onError: () => void }) {
  const player = useVideoPlayer(uri, instance => { instance.loop = false; instance.staysActiveInBackground = false; instance.timeUpdateEventInterval = .05; });
  const { status } = useEvent(player, "statusChange", { status: player.status });
  const completed=useRef(false);
  const lifetime=useRef({player,active:true});
  if(lifetime.current.player!==player){lifetime.current.active=false;lifetime.current={player,active:true};completed.current=false;}
  const token=lifetime.current;
  // Layout cleanup precedes Expo's passive-effect release. Never pause in cleanup.
  useLayoutEffect(()=>{token.active=true;return()=>{token.active=false;};},[player]);
  const pausedRef = useRef(paused); pausedRef.current = paused;
  const safely=(action:()=>void)=>{if(!token.active)return;try{action();}catch{/* Native release can race a queued event; never use a released player. */}};
  const finish=()=>{if(!token.active||pausedRef.current||completed.current)return;completed.current=true;onProgress(1);onFinished();};
  useEventListener(player, "timeUpdate", ({ currentTime }) => safely(()=>{
    if (pausedRef.current || completed.current || player.status !== "readyToPlay" || !player.playing) return;
    const progress = storyVideoProgress(currentTime, player.duration);
    if (progress >= 1) finish(); else onProgress(progress);
  }));
  useEventListener(player, "playToEnd", () => safely(()=>{if(player.status!=="error")finish();}));
  useEventListener(player, "statusChange", ({ status: next }) => { if(token.active && next === "error") onError(); });
  useEffect(() => safely(()=>{
    if (!paused && status === "readyToPlay" && !completed.current) {
      if (storyVideoProgress(player.currentTime, player.duration) >= 1) finish(); else player.play();
    } else player.pause();
  }), [paused, status, player]);
  useEffect(() => { if (token.active && status === "error") onError(); }, [status]);
  useEffect(() => safely(()=>{ player.muted = muted; }), [muted, player]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", state => { if (!token.active)return;if(state !== "active") { pausedRef.current = true; safely(()=>player.pause()); } });
    return () => sub.remove();
  }, [player]);
  return <View style={styles.storyVideoContainer}><VideoView player={player} style={styles.storyViewerImage} nativeControls={false} contentFit="contain" />{status === "loading" || status === "idle" ? <View pointerEvents="none" style={styles.storyVideoState}><ActivityIndicator color="#fff" /><Text style={styles.storyVideoStatusText}>{chatT("storyLoading")}</Text></View> : null}</View>;
}
