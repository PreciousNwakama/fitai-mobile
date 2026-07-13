import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AIChatDrawer } from "./chat";
import { FloatingAIChatButton } from "./design-system";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import { getChatHistory, sendMessage, type ChatMessage } from "../services/ChatService";
import { theme } from "../theme";

const quickSuggestions = ["Meal ideas?", "Workout tips?", "Recovery routine"];
const closeAnimationMs = 260;

export function AICoachAssistant() {
  const { user, isConfigured } = useAuth();
  const { profile } = useProfile();
  const insets = useSafeAreaInsets();
  const [drawerMounted, setDrawerMounted] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | undefined>();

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
    if (drawerMounted) {
      void loadMessages();
    }
  }, [drawerMounted, loadMessages]);

  function openDrawer() {
    setDrawerMounted(true);
    requestAnimationFrame(() => setDrawerOpen(true));
  }

  function closeDrawer() {
    setDrawerOpen(false);
    setTimeout(() => {
      setDrawerMounted(false);
    }, closeAnimationMs);
  }

  const canSend = Boolean(user && draft.trim() && !sending);
  const contextChips = [
    { icon: "👣", label: `${(profile.dailyStepGoal ?? 10000).toLocaleString()} Step Goal` },
    { icon: "🔥", label: `${(profile.dailyCalorieGoal ?? 0).toLocaleString()} Cal` },
    { icon: "💪", label: profile.goal ?? profile.fitnessGoal?.replace(/_/g, " ") ?? "Goal Ready" }
  ];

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

      if (result.userMessage) {
        setMessages((current) => [...current, result.userMessage as ChatMessage]);
      }

      await wait(520);

      if (result.assistantMessage) {
        setMessages((current) => [...current, result.assistantMessage as ChatMessage]);
      }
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
        <FloatingAIChatButton
          onPress={openDrawer}
          style={[
            styles.fabWrap,
            {
              right: theme.spacing.lg,
              bottom: Math.max(insets.bottom, theme.spacing.md) + 84
            }
          ]}
        />
      </View>

      <AIChatDrawer
        visible={drawerMounted}
        open={drawerOpen}
        messages={messages}
        draft={draft}
        loading={loading}
        sending={sending}
        notice={notice}
        contextChips={contextChips}
        quickSuggestions={quickSuggestions}
        canSend={canSend}
        onDraftChange={setDraft}
        onSend={handleSend}
        onMicPress={handleMicPress}
        onClose={closeDrawer}
      />
    </>
  );
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

const styles = StyleSheet.create({
  fabWrap: {
    position: "absolute",
    zIndex: 20
  }
});
