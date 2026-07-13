import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Mic, MoreHorizontal, Send, Sparkles, UserRound, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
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

type AIChatDrawerProps = {
  visible: boolean;
  open: boolean;
  messages: ChatMessage[];
  draft: string;
  loading: boolean;
  sending: boolean;
  notice?: string;
  contextChips?: ContextChip[];
  quickSuggestions: string[];
  canSend: boolean;
  onDraftChange: (value: string) => void;
  onSend: (message?: string) => void;
  onMicPress: () => void;
  onClose: () => void;
};

export function AIChatDrawer({
  visible,
  open,
  messages,
  draft,
  loading,
  sending,
  notice,
  contextChips = [],
  quickSuggestions,
  canSend,
  onDraftChange,
  onSend,
  onMicPress,
  onClose
}: AIChatDrawerProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const progress = useSharedValue(0);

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
          <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
          <Pressable accessibilityRole="button" accessibilityLabel={t("chat.closeCoach", { defaultValue: "Close FitAI Coach" })} onPress={onClose} style={[StyleSheet.absoluteFill, styles.scrim]} />
        </Animated.View>

        <Animated.View style={[styles.drawer, { paddingBottom: Math.max(insets.bottom, 12) }, sheetStyle]}>
          <BlurView intensity={42} tint="dark" style={StyleSheet.absoluteFill} />

          <View style={styles.drawerHeader}>
            <View style={styles.drawerHandle} />
            <View style={styles.headerContent}>
              <View style={styles.headerLeft}>
                <LinearGradient colors={["#6c3ce1", "#4a00e0"]} style={styles.headerAvatar}>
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
                <Pressable accessibilityRole="button" accessibilityLabel={t("chat.coachOptions", { defaultValue: "Coach options" })} onPress={() => HapticService.selection()} style={({ pressed }) => [styles.headerIconButton, pressed && styles.pressed]}>
                  <MoreHorizontal color="#e7e0ee" size={22} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={t("chat.closeCoach", { defaultValue: "Close FitAI Coach" })} onPress={onClose} style={({ pressed }) => [styles.headerIconButton, pressed && styles.pressed]}>
                  <X color="#e7e0ee" size={19} />
                </Pressable>
              </View>
            </View>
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

          <ScrollView ref={scrollRef} style={styles.messagesArea} contentContainerStyle={styles.messagesContainer} showsVerticalScrollIndicator={false}>
            {loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color="#cebdff" />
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
            onChangeText={onDraftChange}
            onSend={() => onSend()}
            onMicPress={onMicPress}
          />

          <Text style={styles.disclaimer}>{t("chat.disclaimer")}</Text>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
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
          <LinearGradient colors={["#6c3ce1", "#4a00e0"]} style={StyleSheet.absoluteFill} />
        ) : (
          <BlurView intensity={18} tint="dark" style={StyleSheet.absoluteFill} />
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
      <LinearGradient colors={["#6c3ce1", "#4a00e0"]} style={styles.avatarGradient}>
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
        <BlurView intensity={18} tint="dark" style={StyleSheet.absoluteFill} />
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
  onChangeText,
  onSend,
  onMicPress
}: {
  value: string;
  canSend: boolean;
  sending: boolean;
  onChangeText: (value: string) => void;
  onSend: () => void;
  onMicPress: () => void;
}) {
  const { t } = useTranslation();
  const [micActive, setMicActive] = useState(false);
  const wave = useSharedValue(0);

  useEffect(() => {
    wave.value = micActive ? withRepeat(withTiming(1, { duration: 900 }), -1, false) : withTiming(0, { duration: 180 });
  }, [micActive, wave]);

  const waveStyle = useAnimatedStyle(() => ({
    opacity: interpolate(wave.value, [0, 1], [0, 0.35]),
    transform: [{ scale: interpolate(wave.value, [0, 1], [1, 1.8]) }]
  }));

  return (
    <View style={styles.inputContainer}>
      <BlurView intensity={18} tint="dark" style={styles.inputRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("chat.voiceInput", { defaultValue: "Voice input" })}
          onPressIn={() => setMicActive(true)}
          onPressOut={() => setMicActive(false)}
          onPress={() => {
            HapticService.impactLight();
            onMicPress();
          }}
          style={({ pressed }) => [styles.micButton, pressed && styles.pressed]}
        >
          <Animated.View style={[styles.micWave, waveStyle]} />
          <Mic color="#cbc3d7" size={20} />
        </Pressable>
        <TextInput
          multiline
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={onSend}
          placeholder={t("chat.placeholder")}
          placeholderTextColor="rgba(255,255,255,0.42)"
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
          <LinearGradient colors={["#6c3ce1", "#4a00e0"]} style={styles.sendGradient}>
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
    backgroundColor: "rgba(0,0,0,0.4)"
  },
  drawer: {
    height: "75%",
    overflow: "hidden",
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(33,30,40,0.7)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.3,
    shadowRadius: 32,
    elevation: 20
  },
  drawerHeader: {
    alignItems: "center",
    paddingTop: 12,
    paddingBottom: 8,
    paddingHorizontal: 24
  },
  drawerHandle: {
    width: 48,
    height: 4,
    marginBottom: 16,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.2)"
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
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20
  },
  headerCopy: {
    flex: 1,
    minWidth: 0
  },
  headerTitle: {
    color: "#e7e0ee",
    fontSize: 24,
    fontWeight: "800",
    lineHeight: 30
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
    backgroundColor: "#47d6ff"
  },
  headerStatusText: {
    color: "#cbc3d7",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  headerActions: {
    flexDirection: "row",
    gap: 8
  },
  headerIconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  chipsContainer: {
    maxHeight: 48,
    paddingHorizontal: 24,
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
    borderColor: "rgba(255,255,255,0.05)",
    borderRadius: 999,
    backgroundColor: "rgba(43,40,50,0.82)"
  },
  chipIcon: {
    fontSize: 16,
    lineHeight: 20
  },
  chipText: {
    color: "#e7e0ee",
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 18,
    textTransform: "capitalize"
  },
  notice: {
    marginHorizontal: 24,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(255,179,176,0.24)",
    borderRadius: 14,
    backgroundColor: "rgba(255,179,176,0.12)"
  },
  noticeText: {
    color: "#ffb3b0",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18
  },
  messagesArea: {
    flex: 1
  },
  messagesContainer: {
    flexGrow: 1,
    gap: 16,
    paddingHorizontal: 24,
    paddingVertical: 16
  },
  loadingRow: {
    minHeight: 120,
    alignItems: "center",
    justifyContent: "center",
    gap: 10
  },
  loadingText: {
    color: "#cbc3d7",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20
  },
  emptyPanel: {
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  emptyTitle: {
    color: "#e7e0ee",
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 21
  },
  emptyText: {
    color: "#cbc3d7",
    marginTop: 4,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20
  },
  messageWrapper: {
    maxWidth: "88%",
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
    backgroundColor: "#6c3ce1"
  },
  messageBubble: {
    maxWidth: "100%",
    overflow: "hidden",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16
  },
  messageBubbleUser: {
    borderTopRightRadius: 4,
    backgroundColor: "#6c3ce1"
  },
  messageBubbleAI: {
    borderTopLeftRadius: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  messageText: {
    fontSize: 16,
    lineHeight: 24
  },
  messageTextUser: {
    color: "#ffffff"
  },
  messageTextAI: {
    color: "#e7e0ee"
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
    color: "rgba(255,255,255,0.42)"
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
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(206,189,255,0.72)"
  },
  suggestionsContainer: {
    maxHeight: 50,
    paddingHorizontal: 24,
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
    borderWidth: 1,
    borderColor: "rgba(108,60,225,0.4)",
    borderRadius: 999,
    backgroundColor: "rgba(108,60,225,0.08)"
  },
  suggestionText: {
    color: "#cebdff",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 18
  },
  inputContainer: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.05)",
    backgroundColor: "rgba(33,30,40,0.5)"
  },
  inputRow: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    borderRadius: 999,
    backgroundColor: "rgba(43,40,50,0.82)",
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
  micWave: {
    position: "absolute",
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#cebdff"
  },
  input: {
    flex: 1,
    maxHeight: 100,
    color: "#e7e0ee",
    fontSize: 16,
    lineHeight: 22,
    paddingVertical: 8
  },
  sendButton: {
    width: 40,
    height: 40,
    overflow: "hidden",
    borderRadius: 20
  },
  sendGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  disclaimer: {
    color: "rgba(255,255,255,0.46)",
    paddingHorizontal: 24,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16,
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
