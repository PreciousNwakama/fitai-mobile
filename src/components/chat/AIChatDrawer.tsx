import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Mic, Send, Sparkles, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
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

import type { ChatMessage } from "../../services/ChatService";
import { HapticService } from "../../services/HapticService";
import { SoundService } from "../../services/SoundService";
import { useFitAITheme } from "../../theme/ThemeProvider";
import { animationSprings } from "../../utils/animations";
import { GlassCard } from "../design-system";

type AIChatDrawerProps = {
  visible: boolean;
  open: boolean;
  messages: ChatMessage[];
  draft: string;
  loading: boolean;
  sending: boolean;
  notice?: string;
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
  quickSuggestions,
  canSend,
  onDraftChange,
  onSend,
  onMicPress,
  onClose
}: AIChatDrawerProps) {
  const { theme } = useFitAITheme();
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
  }, [visible, messages.length, sending]);

  const sheetStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [420, 0]) },
      { scale: interpolate(progress.value, [0, 1], [0.96, 1]) }
    ]
  }));
  const scrimStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 1])
  }));

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalRoot}>
        <Animated.View style={[StyleSheet.absoluteFill, scrimStyle]}>
          <BlurView intensity={30} tint={theme.glass.tint} style={StyleSheet.absoluteFill} />
          <Pressable style={[StyleSheet.absoluteFill, styles.scrim]} onPress={onClose} />
        </Animated.View>

        <Animated.View
          style={[
            styles.sheet,
            {
              minHeight: "70%",
              maxHeight: "70%",
              paddingBottom: Math.max(insets.bottom, 12),
              backgroundColor: Platform.OS === "web" ? theme.glass.backgroundColor : "transparent",
              borderColor: theme.glass.borderColor
            },
            theme.shadows.glass,
            sheetStyle
          ]}
        >
          <BlurView intensity={theme.glass.blurIntensity} tint={theme.glass.tint} style={StyleSheet.absoluteFill} />
          <View style={[styles.handle, { backgroundColor: theme.colors.outlineVariant }]} />
          <ChatHeader onClose={onClose} />

          {notice ? (
            <View style={[styles.notice, { backgroundColor: theme.colors.secondaryFixed }]}>
              <Text style={[styles.noticeText, { color: theme.colors.onSecondaryFixed }]}>{notice}</Text>
            </View>
          ) : null}

          <ScrollView ref={scrollRef} style={styles.messageArea} contentContainerStyle={styles.messageContent} showsVerticalScrollIndicator={false}>
            {loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color={theme.colors.primary} />
                <Text style={[styles.metaText, { color: theme.colors.onSurfaceVariant }]}>Loading coach history...</Text>
              </View>
            ) : messages.length ? (
              messages.map((message, index) => <MessageBubble key={message.id} message={message} index={index} />)
            ) : (
              <GlassCard elevated={false} style={styles.emptyPanel}>
                <Text style={[styles.emptyTitle, { color: theme.colors.onSurface }]}>Ask for the next best step.</Text>
                <Text style={[styles.emptyText, { color: theme.colors.onSurfaceVariant }]}>
                  FitAI will use today's logs and your profile to answer with practical guidance.
                </Text>
              </GlassCard>
            )}

            {sending ? <TypingIndicator /> : null}
          </ScrollView>

          <QuickSuggestions suggestions={quickSuggestions} disabled={sending} onSelect={(suggestion) => onSend(suggestion)} />

          <ChatInput
            value={draft}
            canSend={canSend}
            sending={sending}
            onChangeText={onDraftChange}
            onSend={() => onSend()}
            onMicPress={onMicPress}
          />

          <Text style={[styles.disclaimer, { color: theme.colors.onSurfaceVariant }]}>
            For educational purposes only. Consult your doctor.
          </Text>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function ChatHeader({ onClose }: { onClose: () => void }) {
  const { theme } = useFitAITheme();

  return (
    <GlassCard elevated={false} intensity={22} style={styles.headerCard}>
      <View style={styles.header}>
        <View style={[styles.headerIcon, { backgroundColor: theme.colors.primary }]}>
          <Sparkles color={theme.colors.onPrimary} size={20} />
        </View>
        <View style={styles.headerCopy}>
          <Text style={[styles.title, { color: theme.colors.onSurface }]}>FitAI Coach</Text>
          <Text style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}>
            Personalized from your food, steps, workouts, and goal.
          </Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Close FitAI Coach" onPress={onClose} style={[styles.closeButton, { backgroundColor: theme.colors.surfaceContainerLow }]}>
          <X color={theme.colors.onSurface} size={20} />
        </Pressable>
      </View>
    </GlassCard>
  );
}

function MessageBubble({ message, index }: { message: ChatMessage; index: number }) {
  const { theme } = useFitAITheme();
  const isUser = message.role === "user";
  const enter = useSharedValue(0);

  useEffect(() => {
    enter.value = withDelay(Math.min(index, 6) * 35, withSpring(1, animationSprings.gentle));
  }, [enter, index]);

  const bubbleStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [
      { translateY: interpolate(enter.value, [0, 1], [24, 0]) },
      { scale: interpolate(enter.value, [0, 1], [0.96, 1]) }
    ]
  }));

  return (
    <Animated.View style={[styles.bubbleRow, isUser && styles.bubbleRowUser, bubbleStyle]}>
      {isUser ? (
        <LinearGradient colors={[...theme.gradients.primary]} style={styles.userBubble}>
          <Text style={[styles.userBubbleLabel, { color: theme.colors.onPrimary }]}>You</Text>
          <Text style={[styles.userBubbleText, { color: theme.colors.onPrimary }]}>{message.content}</Text>
        </LinearGradient>
      ) : (
        <GlassCard elevated={false} intensity={18} style={styles.assistantBubble}>
          <Text style={[styles.assistantBubbleLabel, { color: theme.colors.secondary }]}>FitAI</Text>
          <Text style={[styles.assistantBubbleText, { color: theme.colors.onSurface }]}>{message.content}</Text>
        </GlassCard>
      )}
    </Animated.View>
  );
}

function TypingIndicator() {
  const { theme } = useFitAITheme();

  return (
    <View style={styles.typingRow}>
      <GlassCard elevated={false} intensity={18} style={styles.typingBubble}>
        {[0, 1, 2].map((index) => (
          <TypingDot key={index} delay={index * 140} color={theme.colors.secondary} />
        ))}
      </GlassCard>
    </View>
  );
}

function TypingDot({ delay, color }: { delay: number; color: string }) {
  const bounce = useSharedValue(0);

  useEffect(() => {
    bounce.value = withDelay(
      delay,
      withRepeat(withSequence(withTiming(1, { duration: 320 }), withTiming(0, { duration: 320 })), -1, false)
    );
  }, [bounce, delay]);

  const dotStyle = useAnimatedStyle(() => ({
    opacity: interpolate(bounce.value, [0, 1], [0.35, 1]),
    transform: [{ translateY: interpolate(bounce.value, [0, 1], [0, -5]) }]
  }));

  return <Animated.View style={[styles.typingDot, { backgroundColor: color }, dotStyle]} />;
}

function QuickSuggestions({ suggestions, disabled, onSelect }: { suggestions: string[]; disabled: boolean; onSelect: (suggestion: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestionRow}>
      {suggestions.map((suggestion, index) => (
        <QuickSuggestionPill key={suggestion} suggestion={suggestion} index={index} disabled={disabled} onPress={() => onSelect(suggestion)} />
      ))}
    </ScrollView>
  );
}

function QuickSuggestionPill({ suggestion, index, disabled, onPress }: { suggestion: string; index: number; disabled: boolean; onPress: () => void }) {
  const { theme } = useFitAITheme();
  const enter = useSharedValue(0);

  useEffect(() => {
    enter.value = withDelay(index * 90, withSpring(1, animationSprings.gentle));
  }, [enter, index]);

  const style = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: interpolate(enter.value, [0, 1], [16, 0]) }]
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
        style={[styles.suggestionPill, { backgroundColor: theme.colors.surfaceContainerLow }, disabled && styles.disabled]}
      >
        <Text style={[styles.suggestionText, { color: theme.colors.primary }]}>{suggestion}</Text>
      </Pressable>
    </Animated.View>
  );
}

function ChatInput({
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
  const { theme } = useFitAITheme();
  const [micActive, setMicActive] = useState(false);
  const wave = useSharedValue(0);

  useEffect(() => {
    if (micActive) {
      wave.value = withRepeat(withTiming(1, { duration: 900 }), -1, false);
      return;
    }

    wave.value = withTiming(0, { duration: 180 });
  }, [micActive, wave]);

  const waveStyle = useAnimatedStyle(() => ({
    opacity: interpolate(wave.value, [0, 1], [0, 0.3]),
    transform: [{ scale: interpolate(wave.value, [0, 1], [1, 1.85]) }]
  }));

  return (
    <GlassCard elevated={false} intensity={24} style={styles.composerCard}>
      <View style={styles.composer}>
        <TextInput
          multiline
          value={value}
          onChangeText={onChangeText}
          placeholder="Ask FitAI..."
          placeholderTextColor={theme.colors.onSurfaceVariant}
          style={[styles.input, { color: theme.colors.onSurface }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Voice input"
          onPressIn={() => setMicActive(true)}
          onPressOut={() => setMicActive(false)}
          onPress={() => {
            HapticService.impactLight();
            onMicPress();
          }}
          style={[styles.iconButton, { backgroundColor: theme.colors.secondaryFixed }]}
        >
          <Animated.View style={[styles.micWave, { backgroundColor: theme.colors.secondary }, waveStyle]} />
          <Mic color={theme.colors.secondary} size={20} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send message"
          disabled={!canSend}
          onPress={() => {
            HapticService.selection();
            SoundService.play("tap");
            onSend();
          }}
          style={[styles.sendButton, { backgroundColor: theme.colors.primary }, !canSend && styles.disabled]}
        >
          {sending ? <ActivityIndicator color={theme.colors.onPrimary} size="small" /> : <Send color={theme.colors.onPrimary} size={20} />}
        </Pressable>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end"
  },
  scrim: {
    backgroundColor: "rgba(18, 28, 42, 0.34)"
  },
  sheet: {
    gap: 12,
    overflow: "hidden",
    paddingHorizontal: 16,
    paddingTop: 8,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 1
  },
  handle: {
    alignSelf: "center",
    width: 44,
    height: 5,
    borderRadius: 999
  },
  headerCard: {
    borderRadius: 22
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  headerIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 21
  },
  headerCopy: {
    flex: 1,
    minWidth: 0
  },
  title: {
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 24
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 16
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20
  },
  notice: {
    padding: 12,
    borderRadius: 14
  },
  noticeText: {
    fontSize: 13,
    lineHeight: 18
  },
  messageArea: {
    flex: 1
  },
  messageContent: {
    gap: 10,
    paddingVertical: 4
  },
  loadingRow: {
    minHeight: 90,
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  metaText: {
    fontSize: 14,
    lineHeight: 20
  },
  emptyPanel: {
    borderRadius: 18
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 20
  },
  emptyText: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 20
  },
  bubbleRow: {
    flexDirection: "row",
    justifyContent: "flex-start"
  },
  bubbleRowUser: {
    justifyContent: "flex-end"
  },
  userBubble: {
    maxWidth: "86%",
    gap: 4,
    padding: 14,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 6
  },
  assistantBubble: {
    maxWidth: "86%",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 20
  },
  userBubbleLabel: {
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  assistantBubbleLabel: {
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  userBubbleText: {
    fontSize: 15,
    lineHeight: 22
  },
  assistantBubbleText: {
    marginTop: 4,
    fontSize: 15,
    lineHeight: 22
  },
  typingRow: {
    flexDirection: "row",
    justifyContent: "flex-start"
  },
  typingBubble: {
    width: 76,
    borderRadius: 20
  },
  typingDot: {
    width: 7,
    height: 7,
    marginRight: 5,
    borderRadius: 999
  },
  suggestionRow: {
    gap: 8,
    paddingVertical: 2
  },
  suggestionPill: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 999
  },
  suggestionText: {
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 20
  },
  composerCard: {
    borderRadius: 22
  },
  composer: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8
  },
  input: {
    flex: 1,
    maxHeight: 96,
    paddingVertical: 8,
    fontSize: 16,
    lineHeight: 22
  },
  iconButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: 21
  },
  micWave: {
    position: "absolute",
    width: 42,
    height: 42,
    borderRadius: 21
  },
  sendButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 21
  },
  disabled: {
    opacity: 0.45
  },
  disclaimer: {
    fontSize: 12,
    lineHeight: 16,
    textAlign: "center"
  }
});
