import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  AudioSession,
  isTrackReference,
  LiveKitRoom,
  useConnectionState,
  useLocalParticipant,
  useRoomContext,
  useTracks,
  VideoTrack
} from "@livekit/react-native";
import { ConnectionState, Track } from "livekit-client";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Camera, CameraOff, ChevronLeft, Heart, MessageCircle, Mic, MicOff, RefreshCw, Repeat2, Send, Share2, UsersRound, Volume2, VolumeX, X } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, AppState, KeyboardAvoidingView, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "../data/auth";
import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";
import {
  endLiveSession,
  getLiveSessionAccess,
  isUuid,
  joinLiveSession,
  leaveLiveSession,
  loadLiveSessionMessages,
  sendLiveSessionMessage,
  subscribeToLiveSession,
  type LiveKitCredentials,
  type LiveSession,
  type LiveSessionMessage
} from "../services/LiveSessionService";

type ChatItem = { id: string; senderId: string; content: string };

export function LiveWorkoutScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "LiveWorkout">>();
  const { user } = useAuth();
  const sessionId = route.params?.streamId;
  const [session, setSession] = useState<LiveSession | null>(null);
  const [credentials, setCredentials] = useState<LiveKitCredentials | null>(null);
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (!sessionId || !isUuid(sessionId) || !user?.id) {
      setError("This live session is unavailable.");
      setLoading(false);
      return;
    }
    let active = true;
    let unsubscribe: () => void = () => {};
    let joinedAsViewer = false;
    setLoading(true);
    setError(undefined);
    void Promise.all([getLiveSessionAccess(sessionId), loadLiveSessionMessages(sessionId)])
      .then(async ([access, history]) => {
        if (!active) return;
        setSession(access.session);
        setCredentials(access.credentials);
        setMessages(history.map(mapMessage));
        if (access.credentials.role === "viewer") {
          await joinLiveSession(sessionId);
          joinedAsViewer = true;
        }
        unsubscribe = subscribeToLiveSession(sessionId, (next) => {
          if (!active) return;
          setSession(next);
          if (next.status === "ended") setError("This live session has ended.");
        }, (message) => {
          if (!active) return;
          setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, mapMessage(message)]);
        });
      })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "Live video could not be opened."); })
      .finally(() => { if (active) setLoading(false); });
    return () => {
      active = false;
      unsubscribe();
      if (joinedAsViewer) void leaveLiveSession(sessionId);
    };
  // credentials is deliberately excluded so cleanup does not run immediately after access resolves.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryKey, sessionId, user?.id]);

  const goBack = useCallback(() => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate("Main", { screen: "Community" });
  }, [navigation]);

  if (loading) return <StateScreen title="Connecting to the live session" detail="Securing your place in the room..." busy onBack={goBack} />;
  if (!session || !credentials || error) return <StateScreen title={session?.status === "ended" ? "Live session ended" : "Live session unavailable"} detail={error ?? "Please return to HUB and choose an active broadcast."} onBack={goBack} onRetry={session?.status === "ended" ? undefined : () => setRetryKey((value) => value + 1)} />;

  return (
    <LiveKitRoom
      key={`${session.id}-${retryKey}`}
      serverUrl={credentials.serverUrl}
      token={credentials.participantToken}
      connect
      audio={credentials.role === "host"}
      video={credentials.role === "host" ? { facingMode: "user" } : false}
      options={{ adaptiveStream: { pixelDensity: "screen" }, dynacast: true, disconnectOnPageLeave: false }}
      onError={(nextError) => setError(nextError.message || "The live connection failed.")}
      onMediaDeviceFailure={() => setError("Camera or microphone permission was denied. Enable it in phone settings and try again.")}
    >
      <LiveRoom session={session} role={credentials.role} messages={messages} currentUserId={user!.id} onBack={goBack} onRetry={() => setRetryKey((value) => value + 1)} />
    </LiveKitRoom>
  );
}

function LiveRoom({ session, role, messages, currentUserId, onBack, onRetry }: { session: LiveSession; role: "host" | "viewer"; messages: ChatItem[]; currentUserId: string; onBack: () => void; onRetry: () => void }) {
  const connectionState = useConnectionState();
  const room = useRoomContext();
  const { localParticipant } = useLocalParticipant();
  const tracks = useTracks([Track.Source.Camera]);
  const audioTracks = useTracks([Track.Source.Microphone]);
  const hostTrack = tracks.find((track) => isTrackReference(track) && track.participant.identity === session.hostId);
  const visibleTrack = role === "host" ? tracks.find((track) => isTrackReference(track) && track.participant.identity === currentUserId) : hostTrack;
  const [muted, setMuted] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const [frontCamera, setFrontCamera] = useState(true);
  const [chatOpen, setChatOpen] = useState(true);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [appInactive, setAppInactive] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    void AudioSession.startAudioSession();
    const subscription = AppState.addEventListener("change", (state) => setAppInactive(state !== "active"));
    return () => { subscription.remove(); void AudioSession.stopAudioSession(); };
  }, []);

  useEffect(() => {
    if (role !== "host") return;
    if (appInactive) {
      void localParticipant.setCameraEnabled(false);
      void localParticipant.setMicrophoneEnabled(false);
    } else {
      void localParticipant.setCameraEnabled(cameraEnabled, { facingMode: frontCamera ? "user" : "environment" });
      void localParticipant.setMicrophoneEnabled(micEnabled);
    }
  }, [appInactive, cameraEnabled, frontCamera, localParticipant, micEnabled, role]);

  useEffect(() => {
    room.remoteParticipants.forEach((participant) => {
      participant.audioTrackPublications.forEach((publication) => {
        if (muted) publication.setSubscribed(false);
        else publication.setSubscribed(true);
      });
    });
  }, [audioTracks, muted, room]);

  useEffect(() => {
    const timer = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(timer);
  }, [messages]);

  const toggleCamera = async () => {
    try { const next = !cameraEnabled; await localParticipant.setCameraEnabled(next, { facingMode: frontCamera ? "user" : "environment" }); setCameraEnabled(next); }
    catch { Alert.alert("Camera unavailable", "Check camera permission and try again."); }
  };
  const toggleMic = async () => {
    try { const next = !micEnabled; await localParticipant.setMicrophoneEnabled(next); setMicEnabled(next); }
    catch { Alert.alert("Microphone unavailable", "Check microphone permission and try again."); }
  };
  const switchCamera = async () => {
    const nextFront = !frontCamera;
    try { await localParticipant.setCameraEnabled(false); await localParticipant.setCameraEnabled(true, { facingMode: nextFront ? "user" : "environment" }); setFrontCamera(nextFront); setCameraEnabled(true); }
    catch { Alert.alert("Camera unavailable", "Peefit could not switch cameras."); }
  };
  const submit = async () => {
    if (!draft.trim() || sending) return;
    setSending(true);
    try { await sendLiveSessionMessage(session.id, currentUserId, draft); setDraft(""); }
    catch { Alert.alert("Message not sent", "Reconnect and try again."); }
    finally { setSending(false); }
  };
  const endBroadcast = () => Alert.alert("End live session?", "Everyone will be disconnected and the session cannot be resumed.", [
    { text: "Keep live", style: "cancel" },
    { text: "End session", style: "destructive", onPress: () => void endLiveSession(session.id).then(onBack).catch(() => Alert.alert("Could not end session", "Please reconnect and try again.")) }
  ]);
  const share = () => Share.share({ title: session.title, message: `Join ${session.title} live on Peefit: https://peefit.com/live-workout/${session.id}` });
  const reconnecting = connectionState === ConnectionState.Reconnecting || connectionState === ConnectionState.Connecting;
  const disconnected = connectionState === ConnectionState.Disconnected;

  return <View style={styles.root}>
    {visibleTrack && isTrackReference(visibleTrack) ? <VideoTrack trackRef={visibleTrack} style={StyleSheet.absoluteFill} objectFit="cover" mirror={role === "host" && frontCamera} /> : <LinearGradient colors={["#17223C", "#42256E", "#0A6A61"]} style={StyleSheet.absoluteFill} />}
    <LinearGradient colors={["rgba(5,11,24,.68)", "rgba(5,11,24,.08)", "rgba(5,11,24,.78)"]} style={StyleSheet.absoluteFill} />
    <SafeAreaView style={styles.safe}>
      <View style={styles.topRow}>
        <CircleButton label="Back" onPress={onBack}><ChevronLeft color="#fff" size={24} /></CircleButton>
        <View style={styles.liveBadge}><View style={styles.liveDot} /><Text style={styles.liveBadgeText}>{role === "host" ? "YOU ARE LIVE" : "LIVE"}</Text></View>
        <View style={styles.viewerBadge}><UsersRound color="#fff" size={15} /><Text style={styles.viewerText}>{session.viewerCount}</Text></View>
        <CircleButton label="Share live session" onPress={() => void share()}><Share2 color="#fff" size={19} /></CircleButton>
      </View>

      {(reconnecting || disconnected || appInactive) ? <View style={styles.connectionBanner}><RefreshCw color="#fff" size={16} /><Text style={styles.connectionText}>{appInactive ? "Peefit paused video while the app is in the background." : disconnected ? "Connection lost. Tap to reconnect." : "Reconnecting to the live room..."}</Text>{disconnected ? <Pressable onPress={onRetry}><Text style={styles.retryText}>Retry</Text></Pressable> : null}</View> : null}

      {!visibleTrack ? <View style={styles.waiting}><ActivityIndicator color="#fff" /><Text style={styles.waitingTitle}>{role === "host" ? "Starting your camera..." : "Waiting for the creator's video"}</Text><Text style={styles.waitingText}>Chat and viewer presence remain available while video connects.</Text></View> : null}

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.bottomArea}>
        <View style={styles.sessionCopy}><Text numberOfLines={2} style={styles.title}>{session.title}</Text>{session.description ? <Text numberOfLines={2} style={styles.description}>{session.description}</Text> : null}</View>
        {chatOpen ? <BlurView intensity={32} tint="dark" style={styles.chatCard}>
          <View style={styles.chatHeader}><Text style={styles.chatTitle}>Live chat</Text><Pressable onPress={() => setChatOpen(false)}><X color="#fff" size={18} /></Pressable></View>
          <ScrollView ref={scrollRef} style={styles.chatList} contentContainerStyle={styles.chatContent} showsVerticalScrollIndicator={false}>
            {messages.length ? messages.map((message) => <Text key={message.id} style={styles.chatMessage}><Text style={styles.chatName}>{message.senderId === currentUserId ? "You" : "Peefit member"}: </Text>{message.content}</Text>) : <Text style={styles.emptyChat}>Be the first to encourage the creator.</Text>}
          </ScrollView>
          <View style={styles.composer}><TextInput value={draft} onChangeText={setDraft} editable={!sending} maxLength={500} placeholder="Write a message..." placeholderTextColor="rgba(255,255,255,.58)" style={styles.input} returnKeyType="send" onSubmitEditing={() => void submit()} /><Pressable accessibilityRole="button" onPress={() => void submit()} style={styles.sendButton}><Send color="#fff" size={17} /></Pressable></View>
        </BlurView> : null}

        <View style={styles.controls}>
          {role === "host" ? <><CircleButton label={micEnabled ? "Mute microphone" : "Unmute microphone"} onPress={() => void toggleMic()}>{micEnabled ? <Mic color="#fff" size={20} /> : <MicOff color="#fff" size={20} />}</CircleButton><CircleButton label={cameraEnabled ? "Turn camera off" : "Turn camera on"} onPress={() => void toggleCamera()}>{cameraEnabled ? <Camera color="#fff" size={20} /> : <CameraOff color="#fff" size={20} />}</CircleButton><CircleButton label="Switch camera" onPress={() => void switchCamera()}><Repeat2 color="#fff" size={20} /></CircleButton></> : <CircleButton label={muted ? "Unmute video" : "Mute video"} onPress={() => setMuted((value) => !value)}>{muted ? <VolumeX color="#fff" size={20} /> : <Volume2 color="#fff" size={20} />}</CircleButton>}
          <CircleButton label={chatOpen ? "Hide chat" : "Show chat"} onPress={() => setChatOpen((value) => !value)}><MessageCircle color="#fff" size={20} /></CircleButton>
          <CircleButton label="Send heart" onPress={() => HapticService.impactLight()}><Heart color="#FF7188" fill="#FF7188" size={20} /></CircleButton>
          {role === "host" ? <Pressable onPress={endBroadcast} style={styles.endButton}><Text style={styles.endText}>End</Text></Pressable> : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </View>;
}

function StateScreen({ title, detail, busy, onBack, onRetry }: { title: string; detail: string; busy?: boolean; onBack: () => void; onRetry?: () => void }) {
  return <LinearGradient colors={["#F5F0EB", "#EEE7FF", "#DDF5ED"]} style={styles.stateRoot}><SafeAreaView style={styles.stateSafe}><Pressable onPress={onBack} style={styles.lightBack}><ChevronLeft color="#5525B5" size={24} /></Pressable><View style={styles.stateCard}>{busy ? <ActivityIndicator color="#6B38D4" size="large" /> : <RadioStateIcon />}<Text style={styles.stateTitle}>{title}</Text><Text style={styles.stateDetail}>{detail}</Text>{onRetry ? <Pressable onPress={onRetry} style={styles.stateButton}><RefreshCw color="#fff" size={18} /><Text style={styles.stateButtonText}>Try again</Text></Pressable> : null}</View></SafeAreaView></LinearGradient>;
}
function RadioStateIcon() { return <View style={styles.stateIcon}><CameraOff color="#6B38D4" size={28} /></View>; }
function CircleButton({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) { return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.circleButton, pressed && styles.pressed]}>{children}</Pressable>; }
function mapMessage(message: LiveSessionMessage): ChatItem { return { id: message.id, senderId: message.senderId, content: message.content }; }

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#081224" }, safe: { flex: 1, paddingHorizontal: 16 }, topRow: { flexDirection: "row", alignItems: "center", gap: 9, paddingTop: 8 }, circleButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(9,17,34,.62)", borderWidth: 1, borderColor: "rgba(255,255,255,.22)", alignItems: "center", justifyContent: "center" }, pressed: { opacity: .72, transform: [{ scale: .96 }] }, liveBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#E83956", borderRadius: 16, paddingHorizontal: 11, height: 32 }, liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#fff" }, liveBadgeText: { color: "#fff", fontSize: 11, fontWeight: "800" }, viewerBadge: { flex: 1, height: 32, borderRadius: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, backgroundColor: "rgba(9,17,34,.6)" }, viewerText: { color: "#fff", fontWeight: "700", fontSize: 12 }, connectionBanner: { marginTop: 12, borderRadius: 14, padding: 11, backgroundColor: "rgba(217,119,6,.92)", flexDirection: "row", alignItems: "center", gap: 8 }, connectionText: { flex: 1, color: "#fff", fontSize: 12, fontWeight: "600" }, retryText: { color: "#fff", fontWeight: "900" }, waiting: { position: "absolute", top: "36%", left: 36, right: 36, alignItems: "center" }, waitingTitle: { color: "#fff", fontSize: 20, fontWeight: "800", marginTop: 14, textAlign: "center" }, waitingText: { color: "rgba(255,255,255,.75)", fontSize: 13, textAlign: "center", marginTop: 6 }, bottomArea: { marginTop: "auto", paddingBottom: 12 }, sessionCopy: { marginBottom: 10 }, title: { color: "#fff", fontSize: 24, fontWeight: "900" }, description: { color: "rgba(255,255,255,.78)", fontSize: 13, marginTop: 4 }, chatCard: { borderRadius: 20, overflow: "hidden", padding: 13, maxHeight: 230, borderWidth: 1, borderColor: "rgba(255,255,255,.18)" }, chatHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, chatTitle: { color: "#fff", fontWeight: "800", fontSize: 14 }, chatList: { maxHeight: 108, marginTop: 6 }, chatContent: { gap: 5, paddingBottom: 4 }, chatMessage: { color: "rgba(255,255,255,.9)", fontSize: 12, lineHeight: 17 }, chatName: { color: "#B99BFF", fontWeight: "800" }, emptyChat: { color: "rgba(255,255,255,.62)", fontSize: 12, paddingVertical: 12 }, composer: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 }, input: { flex: 1, height: 40, borderRadius: 20, paddingHorizontal: 14, color: "#fff", backgroundColor: "rgba(255,255,255,.12)" }, sendButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#6B38D4", alignItems: "center", justifyContent: "center" }, controls: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 12 }, endButton: { height: 44, minWidth: 62, borderRadius: 22, backgroundColor: "#E83956", alignItems: "center", justifyContent: "center", paddingHorizontal: 15 }, endText: { color: "#fff", fontWeight: "900" }, stateRoot: { flex: 1 }, stateSafe: { flex: 1, padding: 18 }, lightBack: { width: 46, height: 46, borderRadius: 23, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" }, stateCard: { marginTop: "45%", borderRadius: 28, padding: 28, backgroundColor: "rgba(255,255,255,.94)", alignItems: "center" }, stateIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: "#EEE7FF", alignItems: "center", justifyContent: "center" }, stateTitle: { color: "#19142B", fontSize: 23, fontWeight: "900", marginTop: 16, textAlign: "center" }, stateDetail: { color: "#6B6574", fontSize: 14, lineHeight: 20, textAlign: "center", marginTop: 8 }, stateButton: { marginTop: 20, borderRadius: 18, backgroundColor: "#6B38D4", paddingHorizontal: 20, height: 48, flexDirection: "row", alignItems: "center", gap: 8 }, stateButtonText: { color: "#fff", fontWeight: "800" }
});
