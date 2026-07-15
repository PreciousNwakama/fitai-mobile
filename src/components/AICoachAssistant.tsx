import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AIChatDrawer } from "./chat";
import { FloatingAIChatButton } from "./design-system";
import { VoiceSettingsModal } from "./VoiceSettingsModal";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import { clearChatHistory, getChatHistory, sendMessage, type ChatMessage } from "../services/ChatService";
import { voiceService, type VoiceSettings } from "../services/VoiceService";
import { theme } from "../theme";
import { formatLocalizedNumber } from "../utils/localeFormat";
import { localizeWorkoutGoal } from "../utils/workoutLocalization";

const closeAnimationMs = 260;

export function AICoachAssistant() {
  const { t, i18n } = useTranslation();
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
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(voiceService.getSettings());
  const [voiceSettingsVisible, setVoiceSettingsVisible] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState("");

  const createWelcomeMessage = useCallback(
    (): ChatMessage => ({
      id: `daily-welcome-${new Date().toISOString().slice(0, 10)}`,
      userId: user?.id ?? "local",
      role: "assistant",
      content: t("chat.dailyWelcome", {
        defaultValue:
          "Good to see you today. Ask me about meals, workouts, recovery, or your progress and I will help you choose the next best step."
      }),
      createdAt: new Date().toISOString()
    }),
    [t, user?.id]
  );

  const loadMessages = useCallback(async () => {
    if (!user || !isConfigured) {
      setMessages([]);
      return;
    }

    setLoading(true);
    setNotice(undefined);

    try {
      const todayKey = getTodayKey();
      const sessionKey = getSessionStorageKey(user.id);
      const savedDate = await AsyncStorage.getItem(sessionKey);

      if (savedDate !== todayKey) {
        await AsyncStorage.setItem(sessionKey, todayKey);
        setMessages([createWelcomeMessage()]);
        return;
      }

      const history = await getChatHistory(user.id);
      const todayMessages = history.filter((message) => getTodayKey(message.createdAt) === todayKey);
      setMessages(todayMessages.length ? todayMessages : [createWelcomeMessage()]);
    } catch (error) {
      setNotice(getErrorMessage(error, t("chat.loadingHistoryError")));
    } finally {
      setLoading(false);
    }
  }, [createWelcomeMessage, isConfigured, t, user]);

  useEffect(() => {
    if (drawerMounted) {
      void loadMessages();
    }
  }, [drawerMounted, loadMessages]);

  useEffect(() => {
    voiceService.setLanguage(i18n.language);
    void voiceService.loadSettings().then(setVoiceSettings);

    return () => {
      void voiceService.destroyListening();
      voiceService.stopSpeaking();
    };
  }, [i18n.language]);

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
  const quickSuggestions = [t("chat.mealIdeas"), t("chat.workoutTips"), t("chat.recoveryRoutine")];
  const contextChips = [
    {
      icon: "👣",
      label: t("chat.contextStepGoal", {
        steps: formatLocalizedNumber(profile.dailyStepGoal ?? 10000, i18n.language)
      })
    },
    {
      icon: "🔥",
      label: t("chat.contextCalories", {
        calories: formatLocalizedNumber(profile.dailyCalorieGoal ?? 0, i18n.language)
      })
    },
    {
      icon: "💪",
      label: profile.fitnessGoal
        ? localizeWorkoutGoal(i18n.language, profile.fitnessGoal)
        : profile.goal ?? t("chat.goalReady")
    }
  ];

  async function handleSend(nextPrompt = draft) {
    const prompt = nextPrompt.trim();
    if (!user || !prompt || sending) {
      return;
    }

    setDraft("");
    setVoiceTranscript("");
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

      const currentVoiceSettings = voiceService.getSettings();
      if (currentVoiceSettings.enabled && currentVoiceSettings.autoPlay) {
        await voiceService.speak(result.response, {
          onStart: () => setSpeaking(true),
          onDone: () => setSpeaking(false),
          onStopped: () => setSpeaking(false),
          onError: (message) => {
            setSpeaking(false);
            setNotice(message);
          }
        });
      }
    } catch (error) {
      setNotice(getErrorMessage(error, t("chat.respondFailed")));
    } finally {
      setSending(false);
    }
  }

  async function handleMicPress() {
    if (!voiceSettings.enabled) {
      setNotice(t("voice.disabledNotice", { defaultValue: "Voice chat is turned off. Open voice settings to enable it." }));
      setVoiceSettingsVisible(true);
      return;
    }

    if (listening) {
      await voiceService.stopListening();
      setListening(false);
      return;
    }

    setNotice(undefined);
    setVoiceTranscript("");

    try {
      await voiceService.startListening({
        onStart: () => setListening(true),
        onPartialResult: setVoiceTranscript,
        onResult: (text) => {
          setVoiceTranscript(text);
          setDraft(text);
          setListening(false);
          if (text.trim()) {
            void handleSend(text);
          }
        },
        onError: (message) => {
          setListening(false);
          setNotice(message);
        },
        onEnd: () => setListening(false)
      });
    } catch (error) {
      setListening(false);
      setNotice(getErrorMessage(error, t("chat.micNotice")));
    }
  }

  async function handleVoiceSettingsChange(patch: Partial<VoiceSettings>) {
    const nextSettings = await voiceService.updateSettings(patch);
    setVoiceSettings(nextSettings);
    if (!nextSettings.enabled) {
      await voiceService.stopListening();
      voiceService.stopSpeaking();
      setListening(false);
      setSpeaking(false);
    }
  }

  function handleStopSpeaking() {
    voiceService.stopSpeaking();
    setSpeaking(false);
  }

  async function handleClearChat() {
    if (!user) {
      return;
    }

    setLoading(true);
    setNotice(undefined);

    try {
      await clearChatHistory(user.id);
      await AsyncStorage.setItem(getSessionStorageKey(user.id), getTodayKey());
      setMessages([createWelcomeMessage()]);
    } catch (error) {
      setNotice(getErrorMessage(error, t("chat.clearFailed", { defaultValue: "Could not clear chat right now." })));
    } finally {
      setLoading(false);
    }
  }

  async function handleShowHistory() {
    if (!user || !isConfigured) {
      setMessages([createWelcomeMessage()]);
      return;
    }

    setLoading(true);
    setNotice(undefined);

    try {
      const history = await getChatHistory(user.id, 80);
      setMessages(history.length ? history : [createWelcomeMessage()]);
    } catch (error) {
      setNotice(getErrorMessage(error, t("chat.loadingHistoryError", { defaultValue: "Could not load coach history." })));
    } finally {
      setLoading(false);
    }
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
        isListening={listening}
        isSpeaking={speaking}
        voiceEnabled={voiceSettings.enabled}
        voiceTranscript={voiceTranscript}
        onDraftChange={setDraft}
        onSend={handleSend}
        onMicPress={handleMicPress}
        onVoiceSettingsPress={() => setVoiceSettingsVisible(true)}
        onStopSpeaking={handleStopSpeaking}
        onShowHistory={handleShowHistory}
        onClearChat={handleClearChat}
        onClose={closeDrawer}
      />

      <VoiceSettingsModal
        visible={voiceSettingsVisible}
        settings={voiceSettings}
        languageLabel={i18n.language.toUpperCase()}
        onChange={(patch) => {
          void handleVoiceSettingsChange(patch);
        }}
        onClose={() => setVoiceSettingsVisible(false)}
      />
    </>
  );
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getSessionStorageKey(userId: string) {
  return `fitai:ai-chat-session-date:${userId}`;
}

function getTodayKey(value?: string) {
  const date = value ? new Date(value) : new Date();
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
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
