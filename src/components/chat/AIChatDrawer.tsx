import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import {
  ActivityIndicator,
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { ChevronRight, History, Maximize2, MessageCircle, Mic, Minimize2, MoreHorizontal, Send, Sparkles, Trash2, UserRound, Volume2, VolumeX, X } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import type { ChatMessage } from "../../services/ChatService";
import { HapticService } from "../../services/HapticService";
import { SoundService } from "../../services/SoundService";
import { animationSprings } from "../../utils/animations";

type ContextChip = {
  icon: string;
  label: string;
};

export type ChatHistorySession = {
  id: string;
  title: string;
  subtitle: string;
  preview: string;
  count: number;
  messages: ChatMessage[];
};

type AIChatDrawerProps = {
  visible: boolean;
  open: boolean;
  messages: ChatMessage[];
  historyVisible: boolean;
  historyLoading: boolean;
  historySessions: ChatHistorySession[];
  draft: string;
  loading: boolean;
  sending: boolean;
  notice?: string;
  contextChips?: ContextChip[];
  quickSuggestions: string[];
  canSend: boolean;
  isListening?: boolean;
  isSpeaking?: boolean;
  voiceEnabled?: boolean;
  voiceTranscript?: string;
  onDraftChange: (value: string) => void;
  onSend: (message?: string) => void;
  onMicPress: () => void;
  onVoiceSettingsPress?: () => void;
  onStopSpeaking?: () => void;
  onShowHistory: () => void;
  onCloseHistory: () => void;
  onHistorySessionPress: (session: ChatHistorySession) => void;
  onClearChat: () => void;
  onClose: () => void;
};

const minDrawerHeightPercent = 58;
const defaultDrawerHeightPercent = 80;
const fullDrawerHeightPercent = 96;

export function AIChatDrawer({
  visible,
  open,
  messages,
  historyVisible,
  historyLoading,
  historySessions,
  draft,
  loading,
  sending,
  notice,
  contextChips = [],
  quickSuggestions,
  canSend,
  isListening = false,
  isSpeaking = false,
  voiceEnabled = true,
  voiceTranscript,
  onDraftChange,
  onSend,
  onMicPress,
  onVoiceSettingsPress,
  onStopSpeaking,
  onShowHistory,
  onCloseHistory,
  onHistorySessionPress,
  onClearChat,
  onClose
}: AIChatDrawerProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const progress = useSharedValue(0);
  const screenHeight = Dimensions.get("window").height;
  const dragStartHeight = useRef(defaultDrawerHeightPercent);
  const [drawerHeightPercent, setDrawerHeightPercent] = useState(defaultDrawerHeightPercent);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const isExpanded = drawerHeightPercent >= 92;

  const handleToggleExpanded = () => {
    HapticService.selection();
    setMenuOpen(false);
    setConfirmClearOpen(false);
    setDrawerHeightPercent(isExpanded ? defaultDrawerHeightPercent : fullDrawerHeightPercent);
  };

  const handleHistoryPress = () => {
    HapticService.selection();
    setMenuOpen(false);
    setConfirmClearOpen(false);
    onShowHistory();
  };

  const handleClearPress = () => {
    handleConfirmClear();
  };

  const handleConfirmClear = () => {
    HapticService.impactLight();
    setMenuOpen(false);
    setConfirmClearOpen(false);
    onClearChat();
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 4,
        onPanResponderGrant: () => {
          dragStartHeight.current = drawerHeightPercent;
          setMenuOpen(false);
          setConfirmClearOpen(false);
        },
        onPanResponderMove: (_, gesture) => {
          const heightDelta = (gesture.dy / screenHeight) * 100;
          const nextHeight = Math.min(fullDrawerHeightPercent, Math.max(minDrawerHeightPercent, dragStartHeight.current - heightDelta));
          setDrawerHeightPercent(nextHeight);
        },
        onPanResponderRelease: () => {
          setDrawerHeightPercent((current) => {
            if (current >= 90) {
              return fullDrawerHeightPercent;
            }

            if (current <= 66) {
              return minDrawerHeightPercent;
            }

            return defaultDrawerHeightPercent;
          });
        }
      }),
    [drawerHeightPercent, screenHeight]
  );

  useEffect(() => {
    progress.value = withSpring(open ? 1 : 0, animationSprings.gentle);
  }, [open, progress]);

  useEffect(() => {
    if (visible) {
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    }
  }, [messages.length, sending, visible]);

  const sheetStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [620, 0]) },
      { scale: interpolate(progress.value, [0, 1], [0.97, 1]) }
    ]
  }));

  const scrimStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 1])
  }));

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20} style={styles.modalRoot}>
        <Animated.View style={[StyleSheet.absoluteFill, scrimStyle]}>
          <BlurView intensity={34} tint="dark" style={StyleSheet.absoluteFill} />
          <Pressable accessibilityRole="button" accessibilityLabel={t("chat.closeCoach", { defaultValue: "Close FitAI Coach" })} onPress={onClose} style={[StyleSheet.absoluteFill, styles.scrim]} />
        </Animated.View>

        <Animated.View
          style={[
            styles.drawer,
            isExpanded && styles.drawerExpanded,
            { height: `${drawerHeightPercent}%`, paddingBottom: Math.max(insets.bottom, 12) },
            sheetStyle
          ]}
        >
          <BlurView intensity={36} tint="light" style={StyleSheet.absoluteFill} />

          <View style={styles.drawerHeader}>
            <View {...panResponder.panHandlers} style={styles.drawerHandleHitSlop}>
              <View style={styles.drawerHandle} />
            </View>
            <View style={styles.headerContent}>
              <View style={styles.headerLeft}>
                <LinearGradient colors={["#3B82F6", "#8B5CF6"]} style={styles.headerAvatar}>
                  <Sparkles color="#ffffff" size={18} />
                </LinearGradient>
                <View style={styles.headerCopy}>
                  <Text style={styles.headerTitle}>{t("chat.coach")}</Text>
                  <View style={styles.headerStatus}>
                    <View style={styles.headerStatusDot} />
                    <Text style={styles.headerStatusText}>{t("chat.online")}</Text>
                  </View>
                </View>
              </View>
              <View style={styles.headerActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("voice.settings", { defaultValue: "Voice settings" })}
                  onPress={() => {
                    HapticService.selection();
                    onVoiceSettingsPress?.();
                  }}
                  style={({ pressed }) => [styles.headerIconButton, pressed && styles.pressed]}
                >
                  <Volume2 color={voiceEnabled ? "#64748B" : "rgba(100,116,139,0.38)"} size={19} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={isExpanded ? t("chat.collapseCoach", { defaultValue: "Collapse FitAI Coach" }) : t("chat.expandCoach", { defaultValue: "Expand FitAI Coach" })}
                  onPress={handleToggleExpanded}
                  style={({ pressed }) => [styles.headerIconButton, pressed && styles.pressed]}
                >
                  {isExpanded ? <Minimize2 color="#64748B" size={20} /> : <Maximize2 color="#64748B" size={20} />}
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("chat.coachOptions", { defaultValue: "Coach options" })}
                  onPress={() => {
                    HapticService.selection();
                    setMenuOpen((current) => {
                      const next = !current;
                      if (!next) {
                        setConfirmClearOpen(false);
                      }
                      return next;
                    });
                  }}
                  style={({ pressed }) => [styles.headerIconButton, pressed && styles.pressed]}
                >
                  <MoreHorizontal color="#64748B" size={22} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={t("chat.closeCoach", { defaultValue: "Close FitAI Coach" })} onPress={onClose} style={({ pressed }) => [styles.headerIconButton, pressed && styles.pressed]}>
                  <X color="#64748B" size={19} />
                </Pressable>
              </View>
            </View>
            {menuOpen ? (
              <View style={styles.menuPopover}>
                {confirmClearOpen ? (
                  <View style={styles.clearConfirm}>
                    <Text style={styles.clearConfirmTitle}>{t("chat.clearTitle", { defaultValue: "Clear Chat" })}</Text>
                    <Text style={styles.clearConfirmText}>{t("chat.clearConfirm", { defaultValue: "Clear this conversation? Your chat drawer will start fresh for today." })}</Text>
                    <View style={styles.clearConfirmActions}>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setConfirmClearOpen(false)}
                        style={({ pressed }) => [styles.clearCancelButton, pressed && styles.pressed]}
                      >
                        <Text style={styles.clearCancelText}>{t("common.cancel", { defaultValue: "Cancel" })}</Text>
                      </Pressable>
                      <Pressable accessibilityRole="button" onPress={handleConfirmClear} style={({ pressed }) => [styles.clearConfirmButton, pressed && styles.pressed]}>
                        <Text style={styles.clearConfirmButtonText}>{t("chat.clearAction", { defaultValue: "Clear" })}</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <>
                    <Pressable accessibilityRole="button" onPress={handleHistoryPress} style={({ pressed }) => [styles.menuItem, pressed && styles.pressed]}>
                      <History color="#3B82F6" size={17} />
                      <Text style={styles.menuItemText}>{t("chat.historyTitle", { defaultValue: "Chat History" })}</Text>
                    </Pressable>
                    <View style={styles.menuDivider} />
                    <Pressable accessibilityRole="button" onPress={handleClearPress} style={({ pressed }) => [styles.menuItem, pressed && styles.pressed]}>
                      <Trash2 color="#EF4444" size={17} />
                      <Text style={[styles.menuItemText, styles.menuItemDangerText]}>{t("chat.clearTitle", { defaultValue: "Clear Chat" })}</Text>
                    </Pressable>
                  </>
                )}
              </View>
            ) : null}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsContainer} contentContainerStyle={styles.chipsContent}>
            {contextChips.map((chip) => (
              <View key={`${chip.icon}-${chip.label}`} style={styles.chip}>
                <Text style={styles.chipIcon}>{chip.icon}</Text>
                <Text numberOfLines={1} style={styles.chipText}>{chip.label}</Text>
              </View>
            ))}
          </ScrollView>

          {notice ? (
            <View style={styles.notice}>
              <Text style={styles.noticeText}>{notice}</Text>
            </View>
          ) : null}

          {isListening || isSpeaking || voiceTranscript ? (
            <View style={styles.voiceStatus}>
              <View style={styles.voiceStatusLeft}>
                {isSpeaking ? <Volume2 color="#10B981" size={17} /> : <Mic color="#10B981" size={17} />}
                <View style={styles.voiceStatusCopy}>
                  <Text style={styles.voiceStatusTitle}>
                    {isSpeaking
                      ? t("voice.speaking", { defaultValue: "Reading response aloud" })
                      : isListening
                        ? t("voice.listening", { defaultValue: "Listening..." })
                        : t("voice.transcriptReady", { defaultValue: "Voice captured" })}
                  </Text>
                  {voiceTranscript ? <Text numberOfLines={2} style={styles.voiceTranscript}>{voiceTranscript}</Text> : null}
                </View>
              </View>
              {isSpeaking ? (
                <Pressable accessibilityRole="button" accessibilityLabel={t("voice.stopSpeaking", { defaultValue: "Stop speaking" })} onPress={onStopSpeaking} style={({ pressed }) => [styles.voiceStopButton, pressed && styles.pressed]}>
                  <VolumeX color="#ffffff" size={15} />
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <ScrollView ref={scrollRef} style={styles.messagesArea} contentContainerStyle={styles.messagesContainer} showsVerticalScrollIndicator={false}>
            {loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color="#3B82F6" />
                <Text style={styles.loadingText}>{t("chat.loadingHistory", { defaultValue: "Loading coach history..." })}</Text>
              </View>
            ) : messages.length ? (
              messages.map((message, index) => <MessageRow key={message.id} message={message} index={index} />)
            ) : (
              <View style={styles.emptyPanel}>
                <Text style={styles.emptyTitle}>{t("chat.emptyTitle", { defaultValue: "Ask for the next best step." })}</Text>
                <Text style={styles.emptyText}>{t("chat.emptyText", { defaultValue: "FitAI uses your profile, meals, workouts, and progress to give practical guidance." })}</Text>
              </View>
            )}

            {sending ? <TypingIndicator /> : null}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.suggestionsContainer} contentContainerStyle={styles.suggestionsContent}>
            {quickSuggestions.map((suggestion, index) => (
              <SuggestionChip key={suggestion} label={suggestion} index={index} disabled={sending} onPress={() => onSend(suggestion)} />
            ))}
          </ScrollView>

          <ChatComposer
            value={draft}
            canSend={canSend}
            sending={sending}
            isListening={isListening}
            voiceEnabled={voiceEnabled}
            onChangeText={onDraftChange}
            onSend={() => onSend()}
            onMicPress={onMicPress}
          />

          <Text style={styles.disclaimer}>{t("chat.disclaimer")}</Text>
        </Animated.View>

        {historyVisible ? (
          <ChatHistoryPanel
            loading={historyLoading}
            sessions={historySessions}
            onClose={onCloseHistory}
            onSessionPress={onHistorySessionPress}
          />
        ) : null}
      </KeyboardAvoidingView>
    </Modal>
  );
}

function ChatHistoryPanel({
  loading,
  sessions,
  onClose,
  onSessionPress
}: {
  loading: boolean;
  sessions: ChatHistorySession[];
  onClose: () => void;
  onSessionPress: (session: ChatHistorySession) => void;
}) {
  const { t } = useTranslation();

  return (
    <View style={styles.historyOverlay}>
      <BlurView intensity={38} tint="light" style={StyleSheet.absoluteFill} />
      <Pressable accessibilityRole="button" accessibilityLabel={t("common.close", { defaultValue: "Close" })} onPress={onClose} style={[StyleSheet.absoluteFill, styles.historyScrim]} />
      <View style={styles.historySheet}>
        <BlurView intensity={30} tint="light" style={StyleSheet.absoluteFill} />
        <View style={styles.historyHandle} />
        <View style={styles.historyHeader}>
          <View>
            <Text style={styles.historyTitle}>{t("chat.historyTitle", { defaultValue: "Chat History" })}</Text>
            <Text style={styles.historySubtitle}>{t("chat.historySubtitle", { defaultValue: "Load a saved conversation by date." })}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t("common.close", { defaultValue: "Close" })} onPress={onClose} style={({ pressed }) => [styles.historyCloseButton, pressed && styles.pressed]}>
            <X color="#64748B" size={18} />
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.historyState}>
            <ActivityIndicator color="#3B82F6" />
            <Text style={styles.historyStateText}>{t("chat.loadingHistory", { defaultValue: "Loading coach history..." })}</Text>
          </View>
        ) : sessions.length ? (
          <ScrollView showsVerticalScrollIndicator={false} style={styles.historyList} contentContainerStyle={styles.historyListContent}>
            {sessions.map((session) => (
              <Pressable
                key={session.id}
                accessibilityRole="button"
                onPress={() => {
                  HapticService.selection();
                  onSessionPress(session);
                }}
                style={({ pressed }) => [styles.historySession, pressed && styles.pressed]}
              >
                <View style={styles.historySessionIcon}>
                  <MessageCircle color="#3B82F6" size={18} />
                </View>
                <View style={styles.historySessionCopy}>
                  <Text style={styles.historySessionTitle}>{session.title}</Text>
                  <Text numberOfLines={1} style={styles.historySessionPreview}>{session.preview}</Text>
                  <Text style={styles.historySessionMeta}>
                    {session.subtitle} · {t("chat.messageCount", { count: session.count, defaultValue: "{{count}} msgs" })}
                  </Text>
                </View>
                <ChevronRight color="rgba(100,116,139,0.5)" size={18} />
              </Pressable>
            ))}
          </ScrollView>
        ) : (
          <View style={styles.historyState}>
            <MessageCircle color="#3B82F6" size={34} />
            <Text style={styles.historyEmptyTitle}>{t("chat.historyEmptyTitle", { defaultValue: "No chat history yet" })}</Text>
            <Text style={styles.historyStateText}>{t("chat.historyEmpty", { defaultValue: "Past conversations will appear here once you start chatting." })}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function MessageRow({ message, index }: { message: ChatMessage; index: number }) {
  const isUser = message.role === "user";
  const enter = useSharedValue(0);

  useEffect(() => {
    enter.value = withDelay(Math.min(index, 8) * 36, withSpring(1, animationSprings.gentle));
  }, [enter, index]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [
      { translateY: interpolate(enter.value, [0, 1], [20, 0]) },
      { scale: interpolate(enter.value, [0, 1], [0.97, 1]) }
    ]
  }));

  return (
    <Animated.View style={[styles.messageWrapper, isUser ? styles.messageWrapperUser : styles.messageWrapperAI, animatedStyle]}>
      {!isUser ? <CoachAvatar /> : null}
      <View style={[styles.messageBubble, isUser ? styles.messageBubbleUser : styles.messageBubbleAI]}>
        {isUser ? (
          <LinearGradient colors={["#3B82F6", "#8B5CF6"]} style={StyleSheet.absoluteFill} />
        ) : (
          <BlurView intensity={18} tint="light" style={StyleSheet.absoluteFill} />
        )}
        <Text style={[styles.messageText, isUser ? styles.messageTextUser : styles.messageTextAI]}>{message.content}</Text>
        <Text style={[styles.messageTime, isUser ? styles.messageTimeUser : styles.messageTimeAI]}>{formatTime(message.createdAt)}</Text>
      </View>
      {isUser ? <UserAvatar /> : null}
    </Animated.View>
  );
}

function CoachAvatar() {
  return (
    <View style={styles.avatarContainer}>
      <LinearGradient colors={["#3B82F6", "#8B5CF6"]} style={styles.avatarGradient}>
        <Sparkles color="#ffffff" size={14} />
      </LinearGradient>
    </View>
  );
}

function UserAvatar() {
  return (
    <View style={styles.userAvatarContainer}>
      <View style={styles.userAvatar}>
        <UserRound color="#ffffff" size={15} />
      </View>
    </View>
  );
}

function TypingIndicator() {
  return (
    <View style={styles.messageWrapperAI}>
      <CoachAvatar />
      <View style={[styles.messageBubble, styles.messageBubbleAI, styles.typingBubble]}>
        <BlurView intensity={18} tint="light" style={StyleSheet.absoluteFill} />
        <View style={styles.typingDots}>
          {[0, 1, 2].map((index) => (
            <TypingDot key={index} delay={index * 150} />
          ))}
        </View>
      </View>
    </View>
  );
}

function TypingDot({ delay }: { delay: number }) {
  const bounce = useSharedValue(0);

  useEffect(() => {
    bounce.value = withDelay(
      delay,
      withRepeat(withSequence(withTiming(1, { duration: 320 }), withTiming(0, { duration: 320 })), -1, false)
    );
  }, [bounce, delay]);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(bounce.value, [0, 1], [0.35, 1]),
    transform: [{ translateY: interpolate(bounce.value, [0, 1], [0, -5]) }]
  }));

  return <Animated.View style={[styles.typingDot, style]} />;
}

function SuggestionChip({ label, index, disabled, onPress }: { label: string; index: number; disabled: boolean; onPress: () => void }) {
  const enter = useSharedValue(0);

  useEffect(() => {
    enter.value = withDelay(index * 90, withSpring(1, animationSprings.gentle));
  }, [enter, index]);

  const style = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: interpolate(enter.value, [0, 1], [14, 0]) }]
  }));

  return (
    <Animated.View style={style}>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={() => {
          HapticService.selection();
          SoundService.play("tap");
          onPress();
        }}
        style={({ pressed }) => [styles.suggestionChip, disabled && styles.disabled, pressed && styles.pressed]}
      >
        <Text style={styles.suggestionText}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

function ChatComposer({
  value,
  canSend,
  sending,
  isListening,
  voiceEnabled,
  onChangeText,
  onSend,
  onMicPress
}: {
  value: string;
  canSend: boolean;
  sending: boolean;
  isListening: boolean;
  voiceEnabled: boolean;
  onChangeText: (value: string) => void;
  onSend: () => void;
  onMicPress: () => void;
}) {
  const { t } = useTranslation();
  const wave = useSharedValue(0);

  useEffect(() => {
    wave.value = isListening ? withRepeat(withTiming(1, { duration: 900 }), -1, false) : withTiming(0, { duration: 180 });
  }, [isListening, wave]);

  const waveStyle = useAnimatedStyle(() => ({
    opacity: interpolate(wave.value, [0, 1], [0, 0.35]),
    transform: [{ scale: interpolate(wave.value, [0, 1], [1, 1.8]) }]
  }));

  return (
    <View style={styles.inputContainer}>
      <BlurView intensity={18} tint="light" style={styles.inputRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isListening ? t("voice.stopListening", { defaultValue: "Stop listening" }) : t("chat.voiceInput", { defaultValue: "Voice input" })}
          onPress={() => {
            HapticService.impactLight();
            onMicPress();
          }}
          style={({ pressed }) => [styles.micButton, isListening && styles.micButtonActive, !voiceEnabled && styles.disabled, pressed && styles.pressed]}
        >
          <Animated.View style={[styles.micWave, waveStyle]} />
          <Mic color={isListening ? "#ffffff" : "#94A3B8"} size={20} />
        </Pressable>
        <TextInput
          multiline
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={onSend}
          placeholder={t("chat.placeholder")}
          placeholderTextColor="#94A3B8"
          style={styles.input}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("chat.sendMessage", { defaultValue: "Send message" })}
          disabled={!canSend}
          onPress={() => {
            HapticService.selection();
            SoundService.play("tap");
            onSend();
          }}
          style={({ pressed }) => [styles.sendButton, !canSend && styles.disabled, pressed && styles.pressed]}
        >
          <LinearGradient colors={["#3B82F6", "#8B5CF6"]} style={styles.sendGradient}>
            {sending ? <ActivityIndicator color="#ffffff" size="small" /> : <Send color="#ffffff" size={18} />}
          </LinearGradient>
        </Pressable>
      </BlurView>
    </View>
  );
}

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end"
  },
  scrim: {
    backgroundColor: "rgba(10,30,61,0.58)"
  },
  drawer: {
    overflow: "hidden",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.06)",
    backgroundColor: "rgba(255,255,255,0.95)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.18,
    shadowRadius: 34,
    elevation: 20
  },
  drawerExpanded: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28
  },
  drawerHeader: {
    alignItems: "center",
    zIndex: 40,
    elevation: 40,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(10,30,61,0.04)",
    backgroundColor: "rgba(255,255,255,0.74)",
    paddingTop: 12,
    paddingBottom: 12,
    paddingHorizontal: 20
  },
  drawerHandleHitSlop: {
    width: "100%",
    alignItems: "center",
    paddingVertical: 8,
    marginTop: -8,
    marginBottom: 8
  },
  drawerHandle: {
    width: 48,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(100,116,139,0.24)"
  },
  headerContent: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  headerAvatar: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#ffffff",
    borderRadius: 22
  },
  headerCopy: {
    flex: 1,
    minWidth: 0
  },
  headerTitle: {
    color: "#0A1E3D",
    fontSize: 16,
    fontWeight: "800",
    lineHeight: 21
  },
  headerStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  headerStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#10B981"
  },
  headerStatusText: {
    color: "#10B981",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16
  },
  headerActions: {
    flexDirection: "row",
    gap: 6
  },
  headerIconButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: "rgba(59,130,246,0.06)"
  },
  menuPopover: {
    position: "absolute",
    top: 62,
    right: 18,
    zIndex: 100,
    minWidth: 184,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.08)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.98)",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 40
  },
  menuItem: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12
  },
  menuItemText: {
    color: "#0A1E3D",
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 20
  },
  menuItemDangerText: {
    color: "#EF4444"
  },
  menuDivider: {
    height: 1,
    backgroundColor: "rgba(10,30,61,0.06)"
  },
  clearConfirm: {
    gap: 10,
    padding: 14
  },
  clearConfirmTitle: {
    color: "#0A1E3D",
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 20
  },
  clearConfirmText: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17
  },
  clearConfirmActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
    paddingTop: 2
  },
  clearCancelButton: {
    minHeight: 34,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.08)",
    borderRadius: 999,
    backgroundColor: "#F8FAFC"
  },
  clearCancelText: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16
  },
  clearConfirmButton: {
    minHeight: 34,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: "rgba(239,68,68,0.12)"
  },
  clearConfirmButtonText: {
    color: "#EF4444",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  historyOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 30,
    justifyContent: "flex-end"
  },
  historyScrim: {
    backgroundColor: "rgba(10,30,61,0.28)"
  },
  historySheet: {
    maxHeight: "78%",
    minHeight: 320,
    overflow: "hidden",
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 24,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.06)",
    backgroundColor: "rgba(255,255,255,0.96)"
  },
  historyHandle: {
    width: 48,
    height: 4,
    alignSelf: "center",
    marginBottom: 16,
    borderRadius: 999,
    backgroundColor: "rgba(100,116,139,0.24)"
  },
  historyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    marginBottom: 16
  },
  historyTitle: {
    color: "#0A1E3D",
    fontSize: 22,
    fontWeight: "900",
    lineHeight: 28
  },
  historySubtitle: {
    color: "#64748B",
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18
  },
  historyCloseButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
    backgroundColor: "rgba(59,130,246,0.06)"
  },
  historyList: {
    flex: 1
  },
  historyListContent: {
    gap: 10,
    paddingBottom: 10
  },
  historySession: {
    minHeight: 84,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.06)",
    borderRadius: 18,
    backgroundColor: "#FFFFFF"
  },
  historySessionIcon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  historySessionCopy: {
    flex: 1,
    minWidth: 0
  },
  historySessionTitle: {
    color: "#0A1E3D",
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 20
  },
  historySessionPreview: {
    color: "#64748B",
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
    marginTop: 2
  },
  historySessionMeta: {
    color: "rgba(100,116,139,0.66)",
    fontSize: 11,
    fontWeight: "800",
    lineHeight: 15,
    marginTop: 4
  },
  historyState: {
    flex: 1,
    minHeight: 220,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 24
  },
  historyStateText: {
    color: "#64748B",
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    textAlign: "center"
  },
  historyEmptyTitle: {
    color: "#0A1E3D",
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 22
  },
  chipsContainer: {
    zIndex: 0,
    maxHeight: 48,
    backgroundColor: "rgba(255,255,255,0.42)",
    paddingHorizontal: 20,
    paddingVertical: 8
  },
  chipsContent: {
    gap: 8
  },
  chip: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.06)",
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2
  },
  chipIcon: {
    fontSize: 16,
    lineHeight: 20
  },
  chipText: {
    color: "#0A1E3D",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16,
    textTransform: "capitalize"
  },
  notice: {
    marginHorizontal: 20,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(239,68,68,0.18)",
    borderRadius: 14,
    backgroundColor: "rgba(239,68,68,0.08)"
  },
  noticeText: {
    color: "#EF4444",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18
  },
  voiceStatus: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginHorizontal: 20,
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "rgba(16,185,129,0.2)",
    borderRadius: 16,
    backgroundColor: "rgba(16,185,129,0.08)"
  },
  voiceStatusLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  voiceStatusCopy: {
    flex: 1,
    minWidth: 0
  },
  voiceStatusTitle: {
    color: "#10B981",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.6,
    lineHeight: 16,
    textTransform: "uppercase"
  },
  voiceTranscript: {
    color: "#0A1E3D",
    marginTop: 2,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18
  },
  voiceStopButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 17,
    backgroundColor: "#10B981"
  },
  messagesArea: {
    flex: 1
  },
  messagesContainer: {
    flexGrow: 1,
    gap: 16,
    paddingHorizontal: 20,
    paddingVertical: 16
  },
  loadingRow: {
    minHeight: 120,
    alignItems: "center",
    justifyContent: "center",
    gap: 10
  },
  loadingText: {
    color: "#64748B",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20
  },
  emptyPanel: {
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.06)",
    borderRadius: 18,
    backgroundColor: "#FFFFFF"
  },
  emptyTitle: {
    color: "#0A1E3D",
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 21
  },
  emptyText: {
    color: "#64748B",
    marginTop: 4,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20
  },
  messageWrapper: {
    maxWidth: "92%",
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12
  },
  messageWrapperUser: {
    alignSelf: "flex-end",
    flexDirection: "row-reverse"
  },
  messageWrapperAI: {
    alignSelf: "flex-start"
  },
  avatarContainer: {
    width: 32,
    height: 32,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "rgba(59,130,246,0.1)",
    borderRadius: 16
  },
  avatarGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  userAvatarContainer: {
    width: 32,
    height: 32,
    overflow: "hidden",
    borderRadius: 16
  },
  userAvatar: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0A1E3D"
  },
  messageBubble: {
    maxWidth: "100%",
    overflow: "hidden",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    shadowColor: "#0A1E3D",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2
  },
  messageBubbleUser: {
    borderBottomRightRadius: 5,
    backgroundColor: "#3B82F6"
  },
  messageBubbleAI: {
    borderBottomLeftRadius: 5,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.06)",
    backgroundColor: "rgba(255,255,255,0.86)"
  },
  messageText: {
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 22
  },
  messageTextUser: {
    color: "#ffffff"
  },
  messageTextAI: {
    color: "#0A1E3D"
  },
  messageTime: {
    marginTop: 6,
    fontSize: 10,
    fontWeight: "700",
    lineHeight: 13
  },
  messageTimeUser: {
    color: "rgba(255,255,255,0.65)",
    textAlign: "right"
  },
  messageTimeAI: {
    color: "rgba(100,116,139,0.62)"
  },
  typingBubble: {
    paddingHorizontal: 20,
    paddingVertical: 16
  },
  typingDots: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  typingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#94A3B8"
  },
  suggestionsContainer: {
    maxHeight: 50,
    paddingHorizontal: 20,
    paddingVertical: 8
  },
  suggestionsContent: {
    gap: 8
  },
  suggestionChip: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1.5,
    borderColor: "rgba(59,130,246,0.2)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.38)"
  },
  suggestionText: {
    color: "#3B82F6",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16
  },
  inputContainer: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(10,30,61,0.04)",
    backgroundColor: "rgba(255,255,255,0.8)"
  },
  inputRow: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: "rgba(10,30,61,0.06)",
    borderRadius: 999,
    backgroundColor: "rgba(241,245,249,0.62)",
    paddingHorizontal: 8,
    paddingVertical: 5
  },
  micButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: 20
  },
  micButtonActive: {
    backgroundColor: "#10B981"
  },
  micWave: {
    position: "absolute",
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#10B981"
  },
  input: {
    flex: 1,
    maxHeight: 100,
    color: "#0A1E3D",
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    paddingVertical: 8
  },
  sendButton: {
    width: 42,
    height: 42,
    overflow: "hidden",
    borderRadius: 21,
    shadowColor: "#3B82F6",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 4
  },
  sendGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  disclaimer: {
    color: "#94A3B8",
    paddingHorizontal: 20,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.45,
    lineHeight: 13,
    textAlign: "center"
  },
  disabled: {
    opacity: 0.45
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.98 }]
  }
});
