import { LinearGradient } from "expo-linear-gradient";
import { Bot, Mic, Send, Sparkles, X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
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
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import { getChatHistory, sendMessage, type ChatMessage } from "../services/ChatService";
import { theme } from "../theme";

const quickSuggestions = ["What should I eat?", "Workout tips?", "How am I doing?"];

export function AICoachAssistant() {
  const { user, isConfigured } = useAuth();
  const { profile } = useProfile();
  const insets = useSafeAreaInsets();
  const pulse = useRef(new Animated.Value(0)).current;
  const scrollRef = useRef<ScrollView>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | undefined>();

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1200,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1200,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true
        })
      ])
    );

    animation.start();
    return () => animation.stop();
  }, [pulse]);

  const loadMessages = useCallback(async () => {
    if (!user || !isConfigured) {
      setMessages([]);
      return;
    }

    setLoading(true);
    setNotice(undefined);

    try {
      setMessages(await getChatHistory(user.id));
    } catch (error) {
      setNotice(getErrorMessage(error, "Could not load coach history."));
    } finally {
      setLoading(false);
    }
  }, [isConfigured, user]);

  useEffect(() => {
    if (isOpen) {
      void loadMessages();
    }
  }, [isOpen, loadMessages]);

  useEffect(() => {
    if (isOpen) {
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    }
  }, [isOpen, messages.length, sending]);

  const pulseStyle = useMemo(
    () => ({
      opacity: pulse.interpolate({
        inputRange: [0, 1],
        outputRange: [0.28, 0]
      }),
      transform: [
        {
          scale: pulse.interpolate({
            inputRange: [0, 1],
            outputRange: [1, 1.55]
          })
        }
      ]
    }),
    [pulse]
  );

  const canSend = Boolean(user && draft.trim() && !sending);

  async function handleSend(nextPrompt = draft) {
    const prompt = nextPrompt.trim();
    if (!user || !prompt || sending) {
      return;
    }

    setDraft("");
    setSending(true);
    setNotice(undefined);

    try {
      const result = await sendMessage(user.id, prompt, {
        profile,
        email: user.email ?? undefined
      });

      setMessages((current) => [
        ...current,
        ...(result.userMessage ? [result.userMessage] : []),
        ...(result.assistantMessage ? [result.assistantMessage] : [])
      ]);
    } catch (error) {
      setNotice(getErrorMessage(error, "FitAI Coach could not respond right now."));
    } finally {
      setSending(false);
    }
  }

  function handleMicPress() {
    setNotice("Voice input is ready as a UI control. Native speech-to-text can be connected when we add device speech permissions.");
  }

  if (!user) {
    return null;
  }

  return (
    <>
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open FitAI Coach"
          onPress={() => setIsOpen(true)}
          style={({ pressed }) => [
            styles.fabWrap,
            {
              right: theme.spacing.lg,
              bottom: Math.max(insets.bottom, theme.spacing.md) + 84
            },
            pressed && styles.pressed
          ]}
        >
          <Animated.View style={[styles.pulse, pulseStyle]} />
          <LinearGradient colors={[theme.colors.primaryContainer, theme.colors.secondaryContainer]} style={styles.fab}>
            <Bot color={theme.colors.onPrimary} size={24} />
          </LinearGradient>
        </Pressable>
      </View>

      <Modal visible={isOpen} transparent animationType="slide" onRequestClose={() => setIsOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalRoot}>
          <Pressable style={styles.scrim} onPress={() => setIsOpen(false)} />
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, theme.spacing.md) }]}>
            <View style={styles.handle} />
            <View style={styles.header}>
              <View style={styles.headerIcon}>
                <Sparkles color={theme.colors.onPrimary} size={20} />
              </View>
              <View style={styles.headerCopy}>
                <Text style={styles.title}>FitAI Coach</Text>
                <Text style={styles.subtitle}>Personalized from your food, steps, workouts, and goal.</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Close FitAI Coach" onPress={() => setIsOpen(false)} style={styles.closeButton}>
                <X color={theme.colors.onSurface} size={20} />
              </Pressable>
            </View>

            {notice ? (
              <View style={styles.notice}>
                <Text style={styles.noticeText}>{notice}</Text>
              </View>
            ) : null}

            <ScrollView ref={scrollRef} style={styles.messageArea} contentContainerStyle={styles.messageContent}>
              {loading ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator color={theme.colors.primary} />
                  <Text style={styles.metaText}>Loading coach history...</Text>
                </View>
              ) : messages.length ? (
                messages.map((message) => <CoachBubble key={message.id} message={message} />)
              ) : (
                <View style={styles.emptyPanel}>
                  <Text style={styles.emptyTitle}>Ask for the next best step.</Text>
                  <Text style={styles.emptyText}>FitAI will use today's logs and your profile to answer with practical guidance.</Text>
                </View>
              )}

              {sending ? <TypingIndicator /> : null}
            </ScrollView>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestionRow}>
              {quickSuggestions.map((suggestion) => (
                <Pressable key={suggestion} accessibilityRole="button" onPress={() => handleSend(suggestion)} style={styles.suggestionPill}>
                  <Text style={styles.suggestionText}>{suggestion}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <View style={styles.composer}>
              <TextInput
                multiline
                value={draft}
                onChangeText={setDraft}
                placeholder="Ask FitAI..."
                placeholderTextColor={theme.colors.onSurfaceVariant}
                style={styles.input}
              />
              <Pressable accessibilityRole="button" accessibilityLabel="Voice input" onPress={handleMicPress} style={styles.iconButton}>
                <Mic color={theme.colors.secondary} size={20} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Send message"
                disabled={!canSend}
                onPress={() => handleSend()}
                style={[styles.sendButton, !canSend && styles.disabled]}
              >
                <Send color={theme.colors.onPrimary} size={20} />
              </Pressable>
            </View>

            <Text style={styles.disclaimer}>For educational purposes only. Consult your doctor.</Text>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

function CoachBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";

  return (
    <View style={[styles.bubbleRow, isUser && styles.bubbleRowUser]}>
      <View style={[styles.bubble, isUser ? styles.userBubble : styles.assistantBubble]}>
        <Text style={[styles.bubbleLabel, isUser && styles.userBubbleLabel]}>{isUser ? "You" : "FitAI"}</Text>
        <Text style={[styles.bubbleText, isUser && styles.userBubbleText]}>{message.content}</Text>
      </View>
    </View>
  );
}

function TypingIndicator() {
  return (
    <View style={styles.typingBubble}>
      <View style={styles.typingDot} />
      <View style={styles.typingDot} />
      <View style={styles.typingDot} />
    </View>
  );
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

const styles = StyleSheet.create({
  fabWrap: {
    position: "absolute",
    width: 62,
    height: 62,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    ...theme.shadows.ambient
  },
  pulse: {
    position: "absolute",
    width: 62,
    height: 62,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.secondary
  },
  fab: {
    width: 58,
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full
  },
  pressed: {
    opacity: 0.72
  },
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end"
  },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(18, 28, 42, 0.34)"
  },
  sheet: {
    maxHeight: "72%",
    minHeight: 468,
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.sm,
    borderTopLeftRadius: theme.radii.xl,
    borderTopRightRadius: theme.radii.xl,
    backgroundColor: "rgba(248, 249, 255, 0.98)"
  },
  handle: {
    alignSelf: "center",
    width: 44,
    height: 5,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.outlineVariant
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  headerIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primary
  },
  headerCopy: {
    flex: 1
  },
  title: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  subtitle: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    lineHeight: theme.typography.labelSm.lineHeight
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceContainerLow
  },
  notice: {
    padding: theme.spacing.md,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.secondaryFixed
  },
  noticeText: {
    color: theme.colors.onSecondaryFixed,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  messageArea: {
    flex: 1
  },
  messageContent: {
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.xs
  },
  loadingRow: {
    minHeight: 90,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm
  },
  metaText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  emptyPanel: {
    gap: theme.spacing.xs,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surfaceContainerLowest
  },
  emptyTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  emptyText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  bubbleRow: {
    flexDirection: "row",
    justifyContent: "flex-start"
  },
  bubbleRowUser: {
    justifyContent: "flex-end"
  },
  bubble: {
    maxWidth: "86%",
    gap: theme.spacing.xs,
    padding: theme.spacing.md,
    borderRadius: theme.radii.lg
  },
  assistantBubble: {
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    backgroundColor: "rgba(255, 255, 255, 0.86)"
  },
  userBubble: {
    backgroundColor: theme.colors.primary
  },
  bubbleLabel: {
    color: theme.colors.secondary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  userBubbleLabel: {
    color: theme.colors.onPrimary
  },
  bubbleText: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  userBubbleText: {
    color: theme.colors.onPrimary
  },
  typingBubble: {
    width: 68,
    flexDirection: "row",
    gap: theme.spacing.xs,
    padding: theme.spacing.md,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surfaceContainerLowest
  },
  typingDot: {
    width: 7,
    height: 7,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.secondary
  },
  suggestionRow: {
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.xs
  },
  suggestionPill: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceContainerLow
  },
  suggestionText: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  composer: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: theme.spacing.sm,
    padding: theme.spacing.xs,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surfaceContainerLowest
  },
  input: {
    flex: 1,
    maxHeight: 96,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  iconButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.secondaryFixed
  },
  sendButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primary
  },
  disabled: {
    opacity: 0.44
  },
  disclaimer: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    lineHeight: theme.typography.labelSm.lineHeight,
    textAlign: "center"
  }
});
