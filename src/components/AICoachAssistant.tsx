import { chatT } from "../utils/chatLocalization";
import { useCallback, useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AIChatDrawer, type ChatHistorySession } from "./chat";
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
  const tabSafeBottomInset = Platform.OS === "ios" ? Math.max(insets.bottom, 10) : Math.max(insets.bottom, 104);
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
  const [historyVisible, setHistoryVisible] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historySessions, setHistorySessions] = useState<ChatHistorySession[]>([]);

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
    setHistoryVisible(false);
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

    const welcomeMessage = createWelcomeMessage();
    setHistoryVisible(false);
    setHistorySessions([]);
    setMessages([welcomeMessage]);
    setDraft("");
    setVoiceTranscript("");
    setNotice(undefined);

    try {
      await clearChatHistory(user.id);
      await AsyncStorage.setItem(getSessionStorageKey(user.id), getTodayKey());
    } catch (error) {
      setNotice(getErrorMessage(error, t("chat.clearFailed", { defaultValue: "Could not clear chat right now." })));
    }
  }

  async function handleShowHistory() {
    if (!user || !isConfigured) {
      setHistorySessions([]);
      setHistoryVisible(true);
      return;
    }

    setHistoryVisible(true);
    setHistoryLoading(true);
    setNotice(undefined);

    try {
      const history = await getChatHistory(user.id, 240);
      setHistorySessions(createHistorySessions(history, i18n.language));
    } catch (error) {
      setNotice(getErrorMessage(error, t("chat.loadingHistoryError", { defaultValue: "Could not load coach history." })));
    } finally {
      setHistoryLoading(false);
    }
  }

  function handleHistorySessionPress(session: ChatHistorySession) {
    setMessages(session.messages);
    setHistoryVisible(false);
    void AsyncStorage.setItem(getSessionStorageKey(session.messages[0]?.userId ?? user?.id ?? "local"), getTodayKey());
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
              right: theme.spacing.md,
              bottom: tabSafeBottomInset + 72
            }
          ]}
        />
      </View>

      <AIChatDrawer
        visible={drawerMounted}
        open={drawerOpen}
        messages={messages}
        historyVisible={historyVisible}
        historyLoading={historyLoading}
        historySessions={historySessions}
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
        onCloseHistory={() => setHistoryVisible(false)}
        onHistorySessionPress={handleHistorySessionPress}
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

function createHistorySessions(history: ChatMessage[], language: string): ChatHistorySession[] {
  const groups = new Map<string, ChatMessage[]>();

  for (const message of history) {
    const key = getTodayKey(message.createdAt);
    const messages = groups.get(key) ?? [];
    messages.push(message);
    groups.set(key, messages);
  }

  return Array.from(groups.entries())
    .map(([key, messages]) => {
      const sortedMessages = [...messages].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      const firstMessage = sortedMessages.find((message) => message.role === "user") ?? sortedMessages[0];
      const lastMessage = sortedMessages[sortedMessages.length - 1];
      const preview = firstMessage?.content?.trim() || chatT("history");
      const lastDate = new Date(lastMessage?.createdAt ?? key);

      return {
        id: key,
        title: formatHistoryDate(lastDate, language),
        subtitle: formatHistoryTime(lastDate, language),
        preview: preview.length > 72 ? `${preview.slice(0, 72)}...` : preview,
        count: sortedMessages.length,
        messages: sortedMessages
      };
    })
    .sort((a, b) => {
      const aTime = new Date(a.messages[a.messages.length - 1]?.createdAt ?? 0).getTime();
      const bTime = new Date(b.messages[b.messages.length - 1]?.createdAt ?? 0).getTime();
      return bTime - aTime;
    });
}

function formatHistoryDate(date: Date, language: string) {
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleDateString(language, {
    weekday: "short",
    month: "short",
    day: "numeric"
  });
}

function formatHistoryTime(date: Date, language: string) {
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleTimeString(language, {
    hour: "2-digit",
    minute: "2-digit"
  });
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

const styles = StyleSheet.create({
  fabWrap: {
    position: "absolute",
    zIndex: 50,
    elevation: 50,
    backgroundColor: "transparent"
  }
});
