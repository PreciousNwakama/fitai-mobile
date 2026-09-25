import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import {
  Camera,
  CameraOff,
  ChevronDown,
  ChevronLeft,
  Dumbbell,
  Heart,
  MessageCircle,
  Pause,
  Play,
  Radio,
  Send,
  Share2,
  UsersRound,
  Volume2,
  VolumeX,
  X
} from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "../navigation";
import { HapticService } from "../services/HapticService";
import { useAuth } from "../data/auth";
import { isUuid, joinLiveSession, leaveLiveSession, loadLiveSession, loadLiveSessionMessages, sendLiveSessionMessage, subscribeToLiveSession, type LiveSession, type LiveSessionMessage } from "../services/LiveSessionService";

type ChatMessage = {
  id: string;
  user: string;
  message?: string;
  messageKey?: string;
  avatar: string;
};

type FloatingHeart = {
  id: string;
  x: number;
  size: number;
  anim: Animated.Value;
};

const { width: screenWidth } = Dimensions.get("window");

const liveData = {
  id: "1",
  videoUrl: "https://videos.pexels.com/video-files/4761426/4761426-uhd_1440_2560_25fps.mp4",
  poster: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=1200&q=85",
  instructor: {
    name: "Sarah Miller",
    avatar: "https://images.unsplash.com/photo-1607746882042-944635dfe10e?auto=format&fit=crop&w=360&q=85"
  },
  viewers: 1200,
  isLive: true,
  chatMessages: [
    {
      id: "1",
      user: "Emily R.",
      messageKey: "newFeatures.liveWorkout.chat.emily",
      avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=160&q=85"
    },
    {
      id: "2",
      user: "Marcus T.",
      messageKey: "newFeatures.liveWorkout.chat.marcus",
      avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=85"
    },
    {
      id: "3",
      user: "Sophie L.",
      messageKey: "newFeatures.liveWorkout.chat.sophie",
      avatar: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=160&q=85"
    }
  ] satisfies ChatMessage[]
};

function formatViewerCount(value: number) {
  if (value >= 1000) {
    return `${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`;
  }

  return String(value);
}

function mapLiveMessage(message: LiveSessionMessage, currentUserId?: string): ChatMessage {
  return { id: message.id, user: currentUserId && message.senderId === currentUserId ? "You" : "Peefit member", message: message.content, avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=160&q=85" };
}

export function LiveWorkoutScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "LiveWorkout">>();
  const { user } = useAuth();
  const { t } = useTranslation();
  const streamId = route.params?.streamId ?? "";
  const chatScrollRef = useRef<ScrollView>(null);
  const pulse = useRef(new Animated.Value(0)).current;
  const entrance = useRef(new Animated.Value(0)).current;
  const likeScale = useRef(new Animated.Value(1)).current;
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [chatVisible, setChatVisible] = useState(true);
  const [detailsExpanded, setDetailsExpanded] = useState(true);
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(liveData.chatMessages);
  const [hearts, setHearts] = useState<FloatingHeart[]>([]);
  const [liveSession, setLiveSession] = useState<LiveSession | null>(null);
  const liveSessionId = isUuid(streamId) ? streamId : null;

  useEffect(() => {
    if (!liveSessionId) return;
    let mounted = true;
    let unsubscribe: () => void = () => undefined;
    void Promise.all([loadLiveSession(liveSessionId), loadLiveSessionMessages(liveSessionId)]).then(async ([session, messages]) => {
      if (!mounted) return;
      setLiveSession(session);
      setChatMessages(messages.map((message) => mapLiveMessage(message, user?.id)));
      try { await joinLiveSession(liveSessionId); } catch { /* session may be scheduled/ended */ }
      unsubscribe = subscribeToLiveSession(liveSessionId, (next) => { if (mounted) setLiveSession(next); }, (message) => { if (mounted) setChatMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, mapLiveMessage(message, user?.id)]); });
    }).catch(() => undefined);
    return () => { mounted = false; unsubscribe(); void leaveLiveSession(liveSessionId); };
  }, [liveSessionId, user?.id]);

  const pulseStyle = useMemo(() => ({
    opacity: pulse.interpolate({
      inputRange: [0, 1],
      outputRange: [0.35, 1]
    }),
    transform: [
      {
        scale: pulse.interpolate({
          inputRange: [0, 1],
          outputRange: [0.85, 1.28]
        })
      }
    ]
  }), [pulse]);

  const contentStyle = {
    opacity: entrance,
    transform: [
      {
        translateY: entrance.interpolate({
          inputRange: [0, 1],
          outputRange: [20, 0]
        })
      }
    ]
  };

  useEffect(() => {
    Animated.spring(entrance, {
      toValue: 1,
      tension: 72,
      friction: 10,
      useNativeDriver: true
    }).start();

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 850,
          useNativeDriver: true
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 850,
          useNativeDriver: true
        })
      ])
    );

    pulseLoop.start();

    return () => pulseLoop.stop();
  }, [entrance, pulse]);

  useEffect(() => {
    if (!chatVisible) {
      return;
    }

    const timer = setTimeout(() => {
      chatScrollRef.current?.scrollToEnd({ animated: true });
    }, 80);

    return () => clearTimeout(timer);
  }, [chatMessages, chatVisible]);

  async function goBack() {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }

    navigation.navigate("CreatorProfile");
  }

  async function togglePlayback() {
    HapticService.selection();
    setIsPlaying((current) => !current);
  }

  async function toggleMute() {
    HapticService.selection();
    setIsMuted((current) => !current);
  }

  function toggleCamera() {
    HapticService.selection();
    setCameraEnabled((current) => !current);
  }

  function toggleChat() {
    HapticService.selection();
    setChatVisible((current) => !current);
  }

  async function shareLiveWorkout() {
    HapticService.selection();
    await Share.share({
      title: t("newFeatures.liveWorkout.title"),
      message: t("newFeatures.liveWorkout.shareMessage", { name: liveData.instructor.name, title: t("newFeatures.liveWorkout.title") })
    });
  }

  function likeWorkout() {
    HapticService.impactLight();
    Animated.sequence([
      Animated.spring(likeScale, {
        toValue: 0.9,
        friction: 4,
        tension: 180,
        useNativeDriver: true
      }),
      Animated.spring(likeScale, {
        toValue: 1,
        friction: 4,
        tension: 160,
        useNativeDriver: true
      })
    ]).start();

    const nextHeart: FloatingHeart = {
      id: `${Date.now()}-${Math.random()}`,
      x: Math.max(24, Math.min(screenWidth - 72, screenWidth - 112 + Math.random() * 46)),
      size: 22 + Math.random() * 16,
      anim: new Animated.Value(0)
    };

    setHearts((current) => [...current, nextHeart]);

    Animated.timing(nextHeart.anim, {
      toValue: 1,
      duration: 1450,
      useNativeDriver: true
    }).start(() => {
      setHearts((current) => current.filter((heart) => heart.id !== nextHeart.id));
    });
  }

  async function sendChatMessage() {
    const trimmed = chatInput.trim();
    if (!trimmed) {
      return;
    }

    HapticService.selection();
    if (liveSessionId && user?.id) {
      try { await sendLiveSessionMessage(liveSessionId, user.id, trimmed); } catch { return; }
      setChatInput("");
      return;
    }
    setChatMessages((current) => [
      ...current,
        {
          id: `${Date.now()}`,
          user: t("newFeatures.common.you"),
          message: trimmed,
        avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=160&q=85"
      }
    ]);
    setChatInput("");
  }

  return (
    <View style={styles.container}>
      <Image source={{ uri: liveSession?.posterUrl ?? liveData.poster }} style={styles.posterFallback} />
      <LinearGradient colors={["rgba(10,30,61,0.08)", "rgba(10,30,61,0.18)"]} style={styles.video} />
      <LinearGradient colors={["rgba(10,30,61,0.48)", "rgba(10,30,61,0.18)", "rgba(10,30,61,0.72)"]} style={styles.videoTint} />

      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 24}
          style={styles.keyboardView}
        >
          <Animated.View style={[styles.overlayContent, contentStyle]}>
            <View style={styles.topBar}>
              <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack} style={({ pressed }) => [styles.circleButton, pressed && styles.pressed]}>
                <ChevronLeft color="#FFFFFF" size={24} strokeWidth={2.7} />
              </Pressable>

              <View style={styles.liveMeta}>
                <BlurView intensity={20} tint="dark" style={styles.liveBadge}>
                  <Animated.View style={[styles.liveDot, pulseStyle]} />
                  <Text style={styles.liveText}>{t("newFeatures.liveWorkout.live")}</Text>
                </BlurView>
                <BlurView intensity={18} tint="dark" style={styles.viewerBadge}>
                  <UsersRound color="#FFFFFF" size={14} strokeWidth={2.5} />
                  <Text style={styles.viewerText}>{formatViewerCount(liveSession?.viewerCount ?? liveData.viewers)}</Text>
                </BlurView>
              </View>

              <Pressable accessibilityRole="button" accessibilityLabel={isPlaying ? "Pause workout" : "Play workout"} onPress={togglePlayback} style={({ pressed }) => [styles.circleButton, pressed && styles.pressed]}>
                {isPlaying ? <Pause color="#FFFFFF" size={20} fill="#FFFFFF" /> : <Play color="#FFFFFF" size={20} fill="#FFFFFF" />}
              </Pressable>
            </View>

            <View style={styles.titleBlock}>
              <Text style={styles.streamTitle}>{liveSession?.title ?? t("newFeatures.liveWorkout.title")}</Text>
              <Text style={styles.streamSubtitle}>{liveSession?.description ?? t("newFeatures.liveWorkout.subtitle")}</Text>
            </View>

            <BlurView intensity={22} tint="dark" style={styles.instructorBadge}>
              <Image source={{ uri: liveData.instructor.avatar }} style={styles.instructorAvatar} />
              <View style={styles.instructorCopy}>
                <Text style={styles.instructorName}>{liveData.instructor.name}</Text>
                <Text style={styles.instructorRole}>{t("newFeatures.liveWorkout.instructorRole")}</Text>
              </View>
              <Radio color="#FFB4AB" size={17} strokeWidth={2.4} />
            </BlurView>

            <View style={styles.middleLayer}>
              {chatVisible ? (
                <View style={styles.chatPanel}>
                  <ScrollView ref={chatScrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={styles.chatContent}>
                    {chatMessages.map((item) => (
                      <BlurView key={item.id} intensity={18} tint="dark" style={styles.chatBubble}>
                        <Image source={{ uri: item.avatar }} style={styles.chatAvatar} />
                        <View style={styles.chatTextGroup}>
                          <Text style={styles.chatUser}>{item.user}</Text>
                          <Text style={styles.chatMessage}>{item.messageKey ? t(item.messageKey) : item.message}</Text>
                        </View>
                      </BlurView>
                    ))}
                  </ScrollView>
                  <LinearGradient pointerEvents="none" colors={["rgba(10,30,61,0)", "rgba(10,30,61,0.24)"]} style={styles.chatMask} />
                </View>
              ) : (
                <View style={styles.chatHiddenSpace} />
              )}

              <View style={styles.floatingActions}>
                <Animated.View style={{ transform: [{ scale: likeScale }] }}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Like live workout" onPress={likeWorkout} style={({ pressed }) => [styles.actionButton, styles.likeButton, pressed && styles.pressed]}>
                    <Heart color="#FFFFFF" size={21} fill="#FFFFFF" strokeWidth={2.4} />
                  </Pressable>
                </Animated.View>
                <Pressable accessibilityRole="button" accessibilityLabel="Share live workout" onPress={shareLiveWorkout} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
                  <Share2 color="#FFFFFF" size={20} strokeWidth={2.5} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={isMuted ? "Unmute workout" : "Mute workout"} onPress={toggleMute} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
                  {isMuted ? <VolumeX color="#FFFFFF" size={20} strokeWidth={2.5} /> : <Volume2 color="#FFFFFF" size={20} strokeWidth={2.5} />}
                </Pressable>
              </View>
            </View>
          </Animated.View>

          {hearts.map((heart) => (
            <Animated.View
              key={heart.id}
              pointerEvents="none"
              style={[
                styles.floatingHeart,
                {
                  left: heart.x,
                  transform: [
                    {
                      translateY: heart.anim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, -170]
                      })
                    },
                    {
                      scale: heart.anim.interpolate({
                        inputRange: [0, 0.18, 1],
                        outputRange: [0.75, 1.12, 0.88]
                      })
                    }
                  ],
                  opacity: heart.anim.interpolate({
                    inputRange: [0, 0.18, 0.82, 1],
                    outputRange: [0, 1, 1, 0]
                  })
                }
              ]}
            >
              <Heart color="#FF6B6B" fill="#FF6B6B" size={heart.size} />
            </Animated.View>
          ))}

          <View style={[styles.bottomSheet, !detailsExpanded && styles.bottomSheetCollapsed]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <View style={styles.sheetTitleGroup}>
                <Text style={styles.classTitle}>{liveSession?.title ?? t("newFeatures.liveWorkout.title")}</Text>
                {detailsExpanded ? <Text style={styles.classDescription}>{t("newFeatures.liveWorkout.description")}</Text> : null}
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={detailsExpanded ? "Collapse workout details" : "Expand workout details"} onPress={() => setDetailsExpanded((current) => !current)} style={({ pressed }) => [styles.sheetToggle, pressed && styles.pressed]}>
                <ChevronDown color="#44474E" size={22} strokeWidth={2.6} style={!detailsExpanded ? styles.chevronCollapsed : undefined} />
              </Pressable>
            </View>

            {detailsExpanded ? (
              <View style={styles.classMetaRow}>
                <View style={styles.metaPill}>
                  <Radio color="#0058BE" size={15} strokeWidth={2.5} />
                  <Text style={styles.metaPillText}>{t("newFeatures.liveWorkout.difficulty")}</Text>
                </View>
                <View style={styles.metaPill}>
                  <Dumbbell color="#0058BE" size={15} strokeWidth={2.5} />
                  <Text style={styles.metaPillText}>{t("newFeatures.liveWorkout.equipment")}</Text>
                </View>
              </View>
            ) : null}

            <View style={styles.interactionBar}>
              <Pressable accessibilityRole="button" accessibilityLabel={cameraEnabled ? "Turn camera off" : "Turn camera on"} onPress={toggleCamera} style={({ pressed }) => [styles.utilityButton, cameraEnabled && styles.utilityButtonActive, pressed && styles.pressed]}>
                {cameraEnabled ? <Camera color="#FFFFFF" size={19} strokeWidth={2.5} /> : <CameraOff color="#44474E" size={19} strokeWidth={2.5} />}
              </Pressable>
              <View style={styles.inputWrap}>
                <MessageCircle color="#6B7280" size={17} strokeWidth={2.3} />
                  <TextInput
                  accessibilityLabel="Live workout chat message"
                  value={chatInput}
                  onChangeText={setChatInput}
                  placeholder={t("newFeatures.liveWorkout.chatPlaceholder")}
                  placeholderTextColor="rgba(68,71,78,0.52)"
                  style={styles.chatInput}
                  returnKeyType="send"
                  onSubmitEditing={sendChatMessage}
                />
                <Pressable accessibilityRole="button" accessibilityLabel="Send chat message" onPress={sendChatMessage} style={({ pressed }) => [styles.sendButton, pressed && styles.pressed]}>
                  <Send color="#FFFFFF" size={16} strokeWidth={2.6} />
                </Pressable>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={chatVisible ? "Hide live chat" : "Show live chat"} onPress={toggleChat} style={({ pressed }) => [styles.utilityButton, chatVisible && styles.utilityButtonActive, pressed && styles.pressed]}>
                {chatVisible ? <MessageCircle color="#FFFFFF" size={19} strokeWidth={2.5} /> : <X color="#44474E" size={19} strokeWidth={2.5} />}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0A1E3D"
  },
  video: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 1
  },
  posterFallback: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 0,
    resizeMode: "cover"
  },
  videoTint: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 2
  },
  safeArea: {
    flex: 1,
    zIndex: 3
  },
  keyboardView: {
    flex: 1
  },
  overlayContent: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 228
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  circleButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(10,30,61,0.42)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)"
  },
  liveMeta: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    backgroundColor: "rgba(10,30,61,0.38)"
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#BA1A1A"
  },
  liveText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.8
  },
  viewerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 999,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    backgroundColor: "rgba(10,30,61,0.34)"
  },
  viewerText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800"
  },
  titleBlock: {
    marginTop: 18,
    maxWidth: 310
  },
  streamTitle: {
    color: "#FFFFFF",
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "900"
  },
  streamSubtitle: {
    color: "rgba(255,255,255,0.74)",
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
    marginTop: 4
  },
  instructorBadge: {
    marginTop: 14,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 9,
    paddingRight: 13,
    borderRadius: 999,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    backgroundColor: "rgba(10,30,61,0.34)"
  },
  instructorAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.78)"
  },
  instructorCopy: {
    minWidth: 94
  },
  instructorName: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900"
  },
  instructorRole: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 11,
    fontWeight: "700",
    marginTop: 1
  },
  middleLayer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12
  },
  chatPanel: {
    flex: 1,
    maxHeight: 250,
    justifyContent: "flex-end"
  },
  chatContent: {
    gap: 9,
    paddingTop: 18,
    paddingBottom: 12
  },
  chatBubble: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    padding: 10,
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    backgroundColor: "rgba(10,30,61,0.38)",
    maxWidth: 286
  },
  chatAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15
  },
  chatTextGroup: {
    flex: 1
  },
  chatUser: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900"
  },
  chatMessage: {
    color: "rgba(255,255,255,0.82)",
    fontSize: 13,
    lineHeight: 18,
    marginTop: 1
  },
  chatMask: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 40,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18
  },
  chatHiddenSpace: {
    flex: 1
  },
  floatingActions: {
    alignItems: "center",
    gap: 12,
    paddingBottom: 12
  },
  actionButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(10,30,61,0.44)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)"
  },
  likeButton: {
    backgroundColor: "rgba(186,26,26,0.74)"
  },
  floatingHeart: {
    position: "absolute",
    bottom: 198,
    zIndex: 7
  },
  bottomSheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: Platform.OS === "ios" ? 30 : 22,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    backgroundColor: "#F6FAFE",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 18
  },
  bottomSheetCollapsed: {
    paddingBottom: Platform.OS === "ios" ? 24 : 18
  },
  sheetHandle: {
    width: 46,
    height: 5,
    borderRadius: 99,
    backgroundColor: "rgba(68,71,78,0.25)",
    alignSelf: "center",
    marginBottom: 16
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12
  },
  sheetTitleGroup: {
    flex: 1
  },
  classTitle: {
    color: "#171C1F",
    fontSize: 19,
    lineHeight: 24,
    fontWeight: "900"
  },
  classDescription: {
    color: "#44474E",
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
    marginTop: 5
  },
  sheetToggle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EAEEF2"
  },
  chevronCollapsed: {
    transform: [{ rotate: "180deg" }]
  },
  classMetaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
    marginTop: 15
  },
  metaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: "#EAEEF2",
    borderWidth: 1,
    borderColor: "#D8DDE4"
  },
  metaPillText: {
    color: "#171C1F",
    fontSize: 12,
    fontWeight: "800"
  },
  interactionBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginTop: 16
  },
  utilityButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EAEEF2",
    borderWidth: 1,
    borderColor: "#D9DEE7"
  },
  utilityButtonActive: {
    backgroundColor: "#0A1E3D",
    borderColor: "#0A1E3D"
  },
  inputWrap: {
    flex: 1,
    minHeight: 46,
    borderRadius: 24,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 13,
    paddingRight: 5,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(197,198,207,0.78)"
  },
  chatInput: {
    flex: 1,
    color: "#171C1F",
    fontSize: 13,
    fontWeight: "700",
    paddingVertical: Platform.OS === "ios" ? 12 : 8
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0058BE"
  },
  pressed: {
    opacity: 0.74,
    transform: [{ scale: 0.97 }]
  }
});
