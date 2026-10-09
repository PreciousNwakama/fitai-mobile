import { MAX_POST_MEDIA } from "../utils/postMedia";
import { postPublicationErrorMessage } from "../utils/postPublicationError";
import { chatT } from "../utils/chatLocalization";
import { PostPublicationProgress, usePostPublicationProgress } from "../components/PostPublicationProgress";
import { DrawerResizeButton, DrawerCloseButton } from "../components/DrawerControls";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { Bell, Bot, CalendarDays, Camera, ChevronLeft, ChevronRight, CircleUserRound, Dumbbell, FileText, Flame, Globe2, HelpCircle, HeartPulse, Clock3, Bookmark, Heart, LockKeyhole, LogOut, Mail, Moon, MoreHorizontal, PieChart, Languages, MapPin, MessageCircle, Navigation, Plus, Salad, ScanBarcode, Scale, Search, Send, Settings, Share2, ShieldAlert, Sparkles, Star, Sun, Trash2, UsersRound, Volume2, type LucideIcon } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Image as RNImage, Linking, Modal, Platform, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";

import { AppScreen, Card, IconButton, ListRow, MacroBar, MetricCard, PrimaryButton, ProgressRing, SectionHeader, SecondaryButton, ToggleRow } from "../components";
import { VoiceSettingsModal } from "../components/VoiceSettingsModal";
import { buildActivityCalendar, buildActivityTimeline, getCurrentWeekBounds } from "../data/activityCalendar";
import { buildBodyReport } from "../data/bodyReport";
import { clearSyncedCalendarEvents, getCalendarSyncStatus, syncActivityToDeviceCalendar, type CalendarSyncStatus } from "../data/calendarSync";
import { useAuth } from "../data/auth";
import type { ChatMessage } from "../data/chatRepository";
import { addCommunityComment, communityCategories, createCommunityPost, filterCommunityPosts, formatCommunityTime, loadCommunityPosts, toggleCommunityLike, toggleCommunitySave, type CommunityCategory, type CommunityPost } from "../data/community";
import { createFoodLog, loadFoodLogsInRange, loadTodayFoodLogs, type FoodLog, type MealType } from "../data/foodLogsRepository";
import { buildDirectionsUrl, filterGymLocations, getGymLocationsWithStatus, gymCategories, type GymCategory, type GymWithStatus } from "../data/gymFinder";
import { loadHealthSyncStatus, resetHealthPreviewData, syncPreviewHealthData, type HealthSyncStatus } from "../data/healthSync";
import { analyzeFoodLogs, dailyNutritionTargets } from "../data/nutritionAnalysis";
import type { ScannedFoodProduct } from "../data/openFoodFacts";
import { defaultPreferences, loadPreferences, resetPreferences, savePreferences, unitOptions, type AppLanguage, type AppPreferences } from "../data/preferences";
import { useProfile } from "../data/profile";
import { getQuoteOfTheDay, loadQuoteEngagement, quoteCategories, QUOTES, toggleQuoteLike, toggleQuoteSave, trackQuoteShare, type MotivationQuote, type QuoteCategory } from "../data/quotes";
import { cancelLocalReminders, getLocalReminderStatus, syncLocalReminders, type LocalReminderStatus } from "../data/reminders";
import { loadWorkoutsInRange, type WorkoutLog } from "../data/workoutsRepository";
import type { RootStackParamList } from "../navigation";
import { changeAppLanguage, languageOptions as i18nLanguageOptions } from "../i18n";
import { isAuthBypassEnabled } from "../config/preview";
import { supabase } from "../lib/supabase";
import { clearChatHistory, getChatHistory, sendMessage as sendCoachMessage } from "../services/ChatService";
import { handleScanResult } from "../services/BarcodeService";
import { voiceService, type VoiceSettings } from "../services/VoiceService";
import { theme } from "../theme";
import { useFitAITheme } from "../theme/ThemeProvider";
import { getFruitEmoji } from "../utils/avatar";
import { AudienceChip, AudiencePickerSheet } from "../components/privacy/AudiencePickerSheet";
import { usePrivacySettings } from "../hooks/usePrivacySettings";
import { profileVisibilityLabels, type AudienceSelection, type ProfileVisibility } from "../data/privacy";

type FeatureRow = {
  icon: LucideIcon;
  title: string;
  subtitle: string;
};

type FeatureStat = {
  label: string;
  value: string;
};

type SettingsTone = "blue" | "green" | "purple" | "orange" | "red" | "gray";

const reminderHourOptions = Array.from({ length: 12 }, (_, index) => (index + 1).toString());
const reminderMinuteOptions = ["00", "15", "30", "45"];
const reminderPeriodOptions = ["AM", "PM"] as const;
const settingsLightColors = {
  background: "#F5F0EB",
  card: "#FFFFFF",
  primary: "#1A1A2E",
  primaryLight: "#494454",
  accent: "#6B38D4",
  purple: "#A855F7",
  success: "#34D399",
  warning: "#FBBF24",
  danger: "#F87171",
  textSecondary: "#494454",
  textMuted: "#817B88",
  border: "rgba(255,255,255,0.65)"
};
const communityTabs: Array<{ id: "posts" | "motivation" | "saved" | "myPosts"; label: string; icon: string }> = [
  { id: "posts", label: "Posts", icon: "✍️" },
  { id: "motivation", label: "Motivation", icon: "💡" },
  { id: "saved", label: "Saved", icon: "🔖" },
  { id: "myPosts", label: "My Posts", icon: "👤" }
];

type SavedCommunityItem =
  | { id: string; type: "post"; post: CommunityPost }
  | { id: string; type: "quote"; quote: MotivationQuote };

type CommunityFeedItem =
  | { id: string; type: "post"; post: CommunityPost }
  | { id: string; type: "quote"; quote: MotivationQuote };

type FeatureScreenProps = {
  eyebrow: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  accentColor?: string;
  progress?: number;
  status: string;
  stats: FeatureStat[];
  rows: FeatureRow[];
  primaryAction: string;
  secondaryAction?: string;
};

function FeaturePlaceholderScreen({
  eyebrow,
  title,
  subtitle,
  icon: Icon,
  accentColor = theme.colors.primary,
  progress = 0.42,
  status,
  stats,
  rows,
  primaryAction,
  secondaryAction = "Available in a later milestone"
}: FeatureScreenProps) {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return (
    <AppScreen contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label={t("common.back")} color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>{t("appName")}</Text>
      </View>

      <Card style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={[styles.heroIcon, { backgroundColor: accentColor }]}>
            <Icon color={theme.colors.onPrimary} size={28} />
          </View>
          <ProgressRing progress={progress} value={`${Math.round(progress * 100)}%`} label={t("common.mapped", { defaultValue: "mapped" })} size={108} />
        </View>
        <View>
          <Text style={[styles.eyebrow, { color: accentColor }]}>{eyebrow}</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
      </Card>

      <View style={styles.statGrid}>
        {stats.map((stat) => (
          <Card key={stat.label} style={styles.statCard}>
            <Text style={styles.statLabel}>{stat.label}</Text>
            <Text style={styles.statValue}>{stat.value}</Text>
          </Card>
        ))}
      </View>

      <Card style={styles.statusCard}>
        <ShieldAlert color={accentColor} size={22} />
        <View style={styles.statusCopy}>
          <Text style={styles.statusTitle}>{t("common.placeholderStatus", { defaultValue: "Placeholder status" })}</Text>
          <Text style={styles.statusText}>{status}</Text>
        </View>
      </Card>

      <View style={styles.section}>
        <SectionHeader title="Planned Capability" />
        <Card>
          {rows.map((row, index) => (
            <View key={row.title}>
              <ListRow icon={row.icon} title={row.title} subtitle={row.subtitle} color={accentColor} />
              {index < rows.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))}
        </Card>
      </View>

      <View style={styles.actions}>
        <PrimaryButton disabled>{primaryAction}</PrimaryButton>
        <SecondaryButton disabled>{secondaryAction}</SecondaryButton>
      </View>
    </AppScreen>
  );
}

export function AICoachChatScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, isConfigured } = useAuth();
  const { profile } = useProfile();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const loadMessages = useCallback(async () => {
    if (!user || !isConfigured) {
      setMessages([]);
      return;
    }

    setLoading(true);
    setError(undefined);

    try {
      setMessages(await getChatHistory(user.id));
    } catch (loadError) {
      setError(getErrorMessage(loadError, t("chat.loadingHistoryError", { defaultValue: "Could not load AI coach history." })));
    } finally {
      setLoading(false);
    }
  }, [isConfigured, user]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  const canSend = Boolean(user && draft.trim() && !sending);

  async function handleSend() {
    if (!user || !canSend) {
      return;
    }

    const prompt = draft.trim();
    setDraft("");
    setSending(true);
    setError(undefined);

    try {
      const result = await sendCoachMessage(user.id, prompt, {
        profile,
        email: user.email ?? undefined
      });

      setMessages((current) => [
        ...current,
        ...(result.userMessage ? [result.userMessage] : []),
        ...(result.assistantMessage ? [result.assistantMessage] : [])
      ]);
    } catch (sendError) {
      setError(getErrorMessage(sendError, t("chat.notReady", { defaultValue: "AI coach is not ready yet." })));
    } finally {
      setSending(false);
    }
  }

  function handleHistoryPress() {
    setShowMenu(false);
    Alert.alert(
      t("chat.historyTitle", { defaultValue: "Chat History" }),
      messages.length
        ? t("chat.historyLoaded", { defaultValue: "Your saved conversation is already shown here." })
        : t("chat.historyEmpty", { defaultValue: "Past conversations will appear here once you start chatting." })
    );
  }

  function handleClearPress() {
    setShowMenu(false);
    Alert.alert(
      t("chat.clearTitle", { defaultValue: "Clear Chat" }),
      t("chat.clearConfirm", { defaultValue: "Clear this conversation? Your chat will start fresh." }),
      [
        { text: t("common.cancel", { defaultValue: "Cancel" }), style: "cancel" },
        {
          text: t("chat.clearAction", { defaultValue: "Clear" }),
          style: "destructive",
          onPress: async () => {
            setMessages([]);
            if (!user) {
              return;
            }

            try {
              await clearChatHistory(user.id);
            } catch (clearError) {
              setError(getErrorMessage(clearError, t("chat.clearError", { defaultValue: "Could not clear chat history." })));
              void loadMessages();
            }
          }
        }
      ]
    );
  }

  return (
    <AppScreen contentStyle={styles.chatScreen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label={t("common.back")} color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>{t("chat.coach")}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t("chat.coachOptions", { defaultValue: "Coach options" })} onPress={() => setShowMenu((current) => !current)} style={({ pressed }) => [styles.chatMenuButton, pressed && styles.chatPressed]}>
          <MoreHorizontal color="#e7e0ee" size={23} />
        </Pressable>
        {showMenu ? (
          <View style={styles.chatMenuDropdown}>
            <Pressable accessibilityRole="button" onPress={handleClearPress} style={({ pressed }) => [styles.chatMenuItem, pressed && styles.chatPressed]}>
              <Trash2 color="#ffb3b0" size={17} />
              <Text style={[styles.chatMenuItemText, styles.chatMenuItemDangerText]}>{t("chat.clearTitle", { defaultValue: "Clear Chat" })}</Text>
            </Pressable>
            <View style={styles.chatMenuDivider} />
            <Pressable accessibilityRole="button" onPress={handleHistoryPress} style={({ pressed }) => [styles.chatMenuItem, pressed && styles.chatPressed]}>
              <Bookmark color="#cebdff" size={17} />
              <Text style={styles.chatMenuItemText}>{t("chat.historyTitle", { defaultValue: "Chat History" })}</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      <Card style={styles.chatHeroCard}>
        <View style={styles.heroTop}>
          <View style={[styles.heroIcon, { backgroundColor: theme.colors.secondary }]}>
            <Bot color={theme.colors.onPrimary} size={28} />
          </View>
          <View style={styles.chatHeroCopy}>
            <Text style={[styles.eyebrow, { color: theme.colors.secondary }]}>{t("chat.coach")}</Text>
            <Text style={styles.chatTitle}>{t("chat.askTitle", { defaultValue: "Ask about meals, workouts, or your goal." })}</Text>
            <Text style={styles.chatSubtitle}>{t("chat.medicalDisclaimerShort", { defaultValue: "Guidance is informational and should not replace medical advice." })}</Text>
          </View>
        </View>
      </Card>

      {error ? (
        <Card style={styles.chatErrorCard}>
          <ShieldAlert color={theme.colors.error} size={20} />
          <Text style={styles.chatErrorText}>{error}</Text>
        </Card>
      ) : null}

      {!user ? (
        <Card style={styles.statusCard}>
          <MessageCircle color={theme.colors.secondary} size={22} />
          <View style={styles.statusCopy}>
            <Text style={styles.statusTitle}>{t("auth.signInRequired", { defaultValue: "Sign in required" })}</Text>
            <Text style={styles.statusText}>{t("chat.signInRequired", { defaultValue: "Create an account or sign in to save chat history and use the AI coach." })}</Text>
          </View>
        </Card>
      ) : null}

      <View style={styles.chatMessages}>
        {loading ? (
          <View style={styles.chatLoading}>
            <ActivityIndicator color={theme.colors.primary} />
            <Text style={styles.chatMetaText}>{t("chat.loadingHistory")}</Text>
          </View>
        ) : messages.length ? (
          messages.map((message) => <ChatBubble key={message.id} message={message} />)
        ) : (
          <Card style={styles.emptyChatCard}>
            <Sparkles color={theme.colors.secondary} size={22} />
            <View style={styles.statusCopy}>
              <Text style={styles.statusTitle}>{t("chat.startQuestion", { defaultValue: "Start with a practical question" })}</Text>
              <Text style={styles.statusText}>{t("chat.startQuestionSubtitle", { defaultValue: "Try asking how to adjust protein today, what workout fits your goal, or how to recover after training." })}</Text>
            </View>
          </Card>
        )}

        {sending ? (
          <View style={styles.assistantThinking}>
            <ActivityIndicator color={theme.colors.secondary} />
            <Text style={styles.chatMetaText}>{t("chat.thinking", { defaultValue: "Peefit is thinking..." })}</Text>
          </View>
        ) : null}
      </View>

      <Card style={styles.chatComposer}>
        <TextInput
          multiline
          placeholder={t("chat.askPlaceholder", { defaultValue: "Ask Peefit..." })}
          placeholderTextColor={theme.colors.onSurfaceVariant}
          value={draft}
          onChangeText={setDraft}
          style={styles.chatInput}
        />
        <Pressable
          accessibilityRole="button"
          disabled={!canSend}
          onPress={handleSend}
          style={({ pressed }) => [styles.sendButton, (!canSend || pressed) && styles.sendButtonMuted]}
        >
          <Text style={styles.sendButtonText}>{sending ? "..." : t("chat.send", { defaultValue: "Send" })}</Text>
        </Pressable>
      </Card>
    </AppScreen>
  );
}

function ChatBubble({ message }: { message: ChatMessage }) {
  const { t } = useTranslation();
  const isUser = message.role === "user";

  return (
    <View style={[styles.chatBubbleRow, isUser && styles.chatBubbleRowUser]}>
      <View style={[styles.chatBubble, isUser ? styles.userBubble : styles.assistantBubble]}>
        <Text style={[styles.chatBubbleLabel, isUser && styles.userBubbleLabel]}>
          {isUser ? t("chat.you", { defaultValue: "You" }) : "Peefit"}
        </Text>
        <Text style={[styles.chatBubbleText, isUser && styles.userBubbleText]}>{message.content}</Text>
      </View>
    </View>
  );
}

function NutritionPill({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.nutritionPill}>
      <Text style={styles.nutritionPillLabel}>{label}</Text>
      <Text style={styles.nutritionPillValue}>{value}</Text>
    </View>
  );
}

function PreferenceChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.preferenceChip,
        selected && styles.preferenceChipSelected,
        pressed && styles.sendButtonMuted
      ]}
    >
      <Text style={[styles.preferenceChipText, selected && styles.preferenceChipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function formatShortDateTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}

export function BodyReportScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { profile, loading, error } = useProfile();
  const report = useMemo(() => buildBodyReport(profile), [profile]);

  return (
    <AppScreen contentStyle={styles.analysisScreen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label={t("common.back")} color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>{t("bodyReport.title")}</Text>
      </View>

      <Card style={styles.chatHeroCard}>
        <View style={styles.heroTop}>
          <View style={[styles.heroIcon, { backgroundColor: theme.colors.primary }]}>
            <FileText color={theme.colors.onPrimary} size={28} />
          </View>
          <View style={styles.chatHeroCopy}>
            <Text style={[styles.eyebrow, { color: theme.colors.primary }]}>{t("bodyReport.bodySnapshot", { defaultValue: "Body Snapshot" })}</Text>
            <Text style={styles.chatTitle}>BMI, BMR, and energy estimate.</Text>
            <Text style={styles.chatSubtitle}>Free calculations from your onboarding/profile data.</Text>
          </View>
        </View>
      </Card>

      {loading || error ? (
        <Card style={styles.statusCard}>
          <ShieldAlert color={theme.colors.primary} size={22} />
          <View style={styles.statusCopy}>
            <Text style={styles.statusTitle}>{loading ? "Syncing profile" : "Profile sync note"}</Text>
            <Text style={styles.statusText}>{loading ? "Loading your latest profile data..." : error}</Text>
          </View>
        </Card>
      ) : null}

      {!report.isComplete ? (
        <Card style={styles.statusCard}>
          <ShieldAlert color={theme.colors.tertiary} size={22} />
          <View style={styles.statusCopy}>
            <Text style={styles.statusTitle}>{t("bodyReport.moreProfileData", { defaultValue: "More profile data needed" })}</Text>
            <Text style={styles.statusText}>{report.insight}</Text>
          </View>
        </Card>
      ) : null}

      <View style={styles.statGrid}>
        <MetricCard icon={Scale} label={t("bodyReport.bmi")} value={report.bmi ? `${report.bmi}` : "--"} unit={report.bmiCategory} color={theme.colors.primary} style={styles.statMetricCard} />
        <MetricCard icon={Flame} label={t("bodyReport.tdee")} value={report.tdee ? `${report.tdee}` : "--"} unit={t("fuel.kcal")} color="#f97316" style={styles.statMetricCard} />
      </View>

      <View style={styles.statGrid}>
        <MetricCard icon={HeartPulse} label={t("bodyReport.bmr")} value={report.bmr ? `${report.bmr}` : "--"} unit={t("fuel.kcal")} color={theme.colors.secondary} style={styles.statMetricCard} />
        <MetricCard icon={Dumbbell} label={t("profile.goal")} value={profile.goal ?? "--"} color={theme.colors.tertiary} style={styles.statMetricCard} />
      </View>

      <Card style={styles.analysisCard}>
        <SectionHeader title="Profile Inputs" actionLabel={report.isComplete ? "Ready" : "Incomplete"} />
        <ListRow icon={FileText} title="Age and gender" subtitle={`${profile.age ?? "Not set"} · ${profile.gender ?? "Not set"}`} />
        <View style={styles.divider} />
        <ListRow icon={HeartPulse} title="Height and weight" subtitle={`${profile.heightCm ?? "Not set"} cm · ${profile.weightKg ?? "Not set"} kg`} />
        <View style={styles.divider} />
        <ListRow icon={Dumbbell} title="Activity level" subtitle={profile.activityLabel ?? "Not set"} />
      </Card>

      <Card style={styles.statusCard}>
        <Sparkles color={theme.colors.primary} size={22} />
        <View style={styles.statusCopy}>
          <Text style={styles.statusTitle}>{t("bodyReport.fitaiInterpretation", { defaultValue: "Peefit Interpretation" })}</Text>
          <Text style={styles.statusText}>{report.insight}</Text>
        </View>
      </Card>

      <Card style={styles.statusCard}>
        <ShieldAlert color={theme.colors.tertiary} size={22} />
        <View style={styles.statusCopy}>
          <Text style={styles.statusTitle}>{t("bodyReport.wellnessNote", { defaultValue: "Wellness note" })}</Text>
          <Text style={styles.statusText}>These estimates are general planning tools, not a medical diagnosis. PDF export can come later as a premium-style feature.</Text>
        </View>
      </Card>
    </AppScreen>
  );
}

export function ActivityCalendarScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, isConfigured } = useAuth();
  const [foodLogs, setFoodLogs] = useState<FoodLog[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [calendarSyncStatus, setCalendarSyncStatus] = useState<CalendarSyncStatus>();
  const [syncingCalendar, setSyncingCalendar] = useState(false);
  const [calendarError, setCalendarError] = useState<string | undefined>();

  const loadActivity = useCallback(async () => {
    if (!user || !isConfigured) {
      setFoodLogs([]);
      setWorkouts([]);
      return;
    }

    setLoading(true);
    setCalendarError(undefined);

    try {
      const { start, end } = getCurrentWeekBounds();
      const [nextFoods, nextWorkouts] = await Promise.all([
        loadFoodLogsInRange(user.id, start, end),
        loadWorkoutsInRange(user.id, start, end)
      ]);
      setFoodLogs(nextFoods);
      setWorkouts(nextWorkouts);
    } catch (loadError) {
      setCalendarError(getErrorMessage(loadError, "Could not load activity calendar."));
    } finally {
      setLoading(false);
    }
  }, [isConfigured, user]);

  useEffect(() => {
    void loadActivity();
  }, [loadActivity]);

  useEffect(() => {
    let active = true;

    void getCalendarSyncStatus().then((nextStatus) => {
      if (active) {
        setCalendarSyncStatus(nextStatus);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const days = useMemo(() => buildActivityCalendar(foodLogs, workouts), [foodLogs, workouts]);
  const timeline = useMemo(() => buildActivityTimeline(foodLogs, workouts), [foodLogs, workouts]);
  const totalWorkoutMinutes = workouts.reduce((total, workout) => total + (workout.durationMinutes ?? 0), 0);
  const syncableCount = foodLogs.length + workouts.length;

  async function handleCalendarSync() {
    setSyncingCalendar(true);
    const nextStatus = await syncActivityToDeviceCalendar({ foodLogs, workouts });
    setCalendarSyncStatus(nextStatus);
    setCalendarError(undefined);
    setSyncingCalendar(false);
  }

  async function handleClearCalendarSync() {
    setSyncingCalendar(true);
    const nextStatus = await clearSyncedCalendarEvents();
    setCalendarSyncStatus(nextStatus);
    setCalendarError(undefined);
    setSyncingCalendar(false);
  }

  return (
    <AppScreen contentStyle={styles.analysisScreen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label={t("common.back")} color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>{t("calendar.title")}</Text>
      </View>

      <Card style={styles.chatHeroCard}>
        <View style={styles.heroTop}>
          <View style={[styles.heroIcon, { backgroundColor: theme.colors.tertiary }]}>
            <CalendarDays color={theme.colors.onPrimary} size={28} />
          </View>
          <View style={styles.chatHeroCopy}>
            <Text style={[styles.eyebrow, { color: theme.colors.tertiary }]}>{t("calendar.weeklyActivity", { defaultValue: "Weekly Activity" })}</Text>
            <Text style={styles.chatTitle}>Food and workouts in one view.</Text>
            <Text style={styles.chatSubtitle}>Free calendar view from your saved Fuel and Move logs.</Text>
          </View>
        </View>
      </Card>

      {!user ? (
        <Card style={styles.statusCard}>
          <ShieldAlert color={theme.colors.tertiary} size={22} />
          <View style={styles.statusCopy}>
            <Text style={styles.statusTitle}>{t("auth.signInRequired", { defaultValue: "Sign in required" })}</Text>
            <Text style={styles.statusText}>Sign in to see your saved weekly activity.</Text>
          </View>
        </Card>
      ) : null}

      {calendarError ? <Text style={styles.chatErrorText}>{calendarError}</Text> : null}

      <View style={styles.statGrid}>
        <MetricCard icon={Dumbbell} label={t("progress.workouts")} value={`${workouts.length}`} unit={t("progress.week")} color={theme.colors.tertiary} style={styles.statMetricCard} />
        <MetricCard icon={Salad} label={t("nutritionAnalysis.foods", { defaultValue: "Foods" })} value={`${foodLogs.length}`} unit={t("nutritionAnalysis.logged")} color={theme.colors.primary} style={styles.statMetricCard} />
      </View>

      <Card style={styles.analysisCard}>
        <SectionHeader title="This Week" actionLabel={loading ? "Loading" : `${totalWorkoutMinutes} min`} />
        <View style={styles.weekGrid}>
          {days.map((day) => (
            <View key={day.key} style={styles.dayTile}>
              <Text style={styles.dayLabel}>{day.label}</Text>
              <Text style={styles.dayDate}>{day.dateLabel}</Text>
              <View style={styles.dayScoreTrack}>
                <View style={[styles.dayScoreFill, { height: `${Math.max(day.score, 8)}%` }]} />
              </View>
              <Text style={styles.dayMeta}>{day.workoutCount ? `${day.workoutCount}w` : "--"}</Text>
              <Text style={styles.dayMeta}>{day.foodCount ? `${day.foodCount}f` : "--"}</Text>
            </View>
          ))}
        </View>
      </Card>

      <View style={styles.section}>
        <SectionHeader title="Recent Activity" actionLabel={timeline.length ? `${timeline.length}` : "Empty"} />
        <Card>
          {loading ? (
            <View style={styles.lookupLoading}>
              <ActivityIndicator color={theme.colors.tertiary} />
              <Text style={styles.chatMetaText}>Loading activity...</Text>
            </View>
          ) : timeline.length ? (
            timeline.slice(0, 8).map((item, index) => (
              <View key={item.id}>
                <ListRow
                  icon={item.type === "workout" ? Dumbbell : Salad}
                  title={item.title}
                  subtitle={`${item.subtitle} · ${formatShortDateTime(item.timestamp)}`}
                  value={item.type === "workout" ? "Move" : "Fuel"}
                  color={item.type === "workout" ? theme.colors.tertiary : theme.colors.primary}
                />
                {index < Math.min(timeline.length, 8) - 1 ? <View style={styles.divider} /> : null}
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>No activity logged this week yet. Add food in Fuel or save a workout in Move.</Text>
          )}
        </Card>
      </View>

      <Card style={styles.statusCard}>
        <CalendarDays color={calendarSyncStatus?.supported ? theme.colors.tertiary : theme.colors.onSurfaceVariant} size={22} />
        <View style={styles.statusCopy}>
          <Text style={styles.statusTitle}>
            {calendarSyncStatus?.supported ? t("calendar.deviceCalendarSync", { defaultValue: "Device Calendar Sync" }) : t("calendar.browserPreviewMode", { defaultValue: "Browser Preview Mode" })}
          </Text>
          <Text style={styles.statusText}>
            {calendarSyncStatus?.message ?? t("calendar.checkingSupport", { defaultValue: "Checking calendar sync support..." })}
          </Text>
        </View>
      </Card>

      <View style={styles.actions}>
        <PrimaryButton
          disabled={!calendarSyncStatus?.supported || syncingCalendar || syncableCount === 0}
          onPress={handleCalendarSync}
        >
          {syncingCalendar ? t("common.syncing") : t("calendar.syncActivity", { count: syncableCount })}
        </PrimaryButton>
        <SecondaryButton disabled={!calendarSyncStatus?.supported || syncingCalendar} onPress={handleClearCalendarSync}>
          {t("calendar.removeSyncedEvents")}
        </SecondaryButton>
      </View>
    </AppScreen>
  );
}

export function GymFinderScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const gyms = useMemo(() => getGymLocationsWithStatus(), []);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<GymCategory>("All");
  const [selectedGymId, setSelectedGymId] = useState(gyms[0]?.id);
  const [mapsStatus, setMapsStatus] = useState<string>();

  const filteredGyms = useMemo(
    () => filterGymLocations(gyms, { query, category: selectedCategory }),
    [gyms, query, selectedCategory]
  );
  const selectedGym = filteredGyms.find((gym) => gym.id === selectedGymId) ?? filteredGyms[0] ?? gyms[0];
  const openCount = gyms.filter((gym) => gym.openNow).length;
  const ratedGyms = gyms.filter((gym) => typeof gym.rating === "number");
  const averageRating = ratedGyms.length ? ratedGyms.reduce((sum, gym) => sum + (gym.rating ?? 0), 0) / ratedGyms.length : 0;

  async function openDirections(gym: GymWithStatus) {
    const url = buildDirectionsUrl(gym, Platform.OS);

    try {
      await Linking.openURL(url);
      setMapsStatus(`Opening directions to ${gym.name}.`);
    } catch {
      setMapsStatus("Could not open maps from this preview runtime.");
    }
  }

  return (
    <AppScreen contentStyle={styles.analysisScreen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label={t("common.back")} color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>{t("gymFinder.title")}</Text>
      </View>

      <Card style={styles.chatHeroCard}>
        <View style={styles.heroTop}>
          <View style={[styles.heroIcon, { backgroundColor: theme.colors.secondary }]}>
            <MapPin color={theme.colors.onPrimary} size={28} />
          </View>
          <View style={styles.chatHeroCopy}>
            <Text style={[styles.eyebrow, { color: theme.colors.secondary }]}>{t("gymFinder.nearbyTraining", { defaultValue: "Nearby Training" })}</Text>
            <Text style={styles.chatTitle}>Find a place that fits today's workout.</Text>
            <Text style={styles.chatSubtitle}>Preview listings for now. Live location and Places API can be added near launch.</Text>
          </View>
        </View>
      </Card>

      <View style={styles.statGrid}>
        <MetricCard icon={MapPin} label={t("gymFinder.nearby")} value={`${gyms.length}`} unit={t("gymFinder.spots", { defaultValue: "spots" })} color={theme.colors.secondary} style={styles.statMetricCard} />
        <MetricCard icon={Star} label={t("gymFinder.rating")} value={averageRating.toFixed(1)} unit={t("gymFinder.avg", { defaultValue: "avg" })} color={theme.colors.tertiary} style={styles.statMetricCard} />
      </View>

      <Card style={styles.mapPreviewCard}>
        <SectionHeader title="Map Preview" actionLabel={`${openCount} open`} />
        <View style={styles.mapCanvas}>
          <View style={[styles.mapRoad, styles.mapRoadPrimary]} />
          <View style={[styles.mapRoad, styles.mapRoadSecondary]} />
          <View style={styles.mapCenterPulse}>
            <Text style={styles.mapCenterText}>{t("gymFinder.you", { defaultValue: "You" })}</Text>
          </View>
          {gyms.slice(0, 6).map((gym, index) => (
            <Pressable
              accessibilityRole="button"
              key={gym.id}
              onPress={() => setSelectedGymId(gym.id)}
              style={[
                styles.mapPin,
                {
                  left: `${18 + ((index * 19) % 64)}%`,
                  top: `${18 + ((index * 23) % 58)}%`,
                  backgroundColor: selectedGym?.id === gym.id ? theme.colors.tertiary : theme.colors.primary
                }
              ]}
            >
              <MapPin color={theme.colors.onPrimary} size={14} />
            </Pressable>
          ))}
        </View>
        {selectedGym ? (
          <View style={styles.mapSelectedRow}>
            <View style={styles.statusCopy}>
              <Text style={styles.statusTitle}>{selectedGym.name}</Text>
              <Text style={styles.statusText}>{selectedGym.distanceMiles.toFixed(1)} mi away - {selectedGym.statusLabel}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={() => openDirections(selectedGym)} style={styles.compactIconButton}>
              <Navigation color={theme.colors.onPrimary} size={18} />
            </Pressable>
          </View>
        ) : null}
      </Card>

      <Card style={styles.analysisCard}>
        <View style={styles.searchBox}>
          <Search color={theme.colors.onSurfaceVariant} size={20} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t("gymFinder.searchPlaceholder", { defaultValue: "Search gyms, studios, recovery..." })}
            placeholderTextColor={theme.colors.onSurfaceVariant}
            style={styles.searchInput}
          />
        </View>
        <View style={styles.optionGrid}>
          {gymCategories.map((category) => (
            <PreferenceChip
              key={category}
              label={category}
              selected={selectedCategory === category}
              onPress={() => setSelectedCategory(category)}
            />
          ))}
        </View>
      </Card>

      {mapsStatus ? <Text style={styles.scannerStatusText}>{mapsStatus}</Text> : null}

      <View style={styles.section}>
        <SectionHeader title="Recommended Nearby" actionLabel={`${filteredGyms.length} results`} />
        {filteredGyms.length ? (
          filteredGyms.map((gym) => (
            <GymLocationCard
              key={gym.id}
              gym={gym}
              selected={selectedGym?.id === gym.id}
              onSelect={() => setSelectedGymId(gym.id)}
              onDirections={() => openDirections(gym)}
            />
          ))
        ) : (
          <Card>
            <Text style={styles.emptyText}>No preview gyms match that search. Try a different category or keyword.</Text>
          </Card>
        )}
      </View>

      <Card style={styles.statusCard}>
        <ShieldAlert color={theme.colors.secondary} size={22} />
        <View style={styles.statusCopy}>
          <Text style={styles.statusTitle}>Free-first maps</Text>
          <Text style={styles.statusText}>This milestone avoids live location permissions and paid Places requests. Native map view and real nearby search can plug into this screen later.</Text>
        </View>
      </Card>
    </AppScreen>
  );
}

function GymLocationCard({
  gym,
  selected,
  onSelect,
  onDirections
}: {
  gym: GymWithStatus;
  selected: boolean;
  onSelect: () => void;
  onDirections: () => void;
}) {
  const { t } = useTranslation();

  return (
    <Card style={[styles.gymCard, selected && styles.gymCardSelected]}>
      <Pressable accessibilityRole="button" onPress={onSelect} style={styles.gymCardPressArea}>
        <View style={styles.gymHeaderRow}>
          <View style={styles.gymTitleBlock}>
            <Text style={styles.gymName}>{gym.name}</Text>
            <Text style={styles.gymMeta}>{gym.category} - {gym.neighborhood} - {gym.priceTier}</Text>
          </View>
          <View style={[styles.openBadge, gym.openNow ? styles.openBadgeActive : styles.openBadgeMuted]}>
            <Text style={[styles.openBadgeText, gym.openNow && styles.openBadgeTextActive]}>
              {gym.openNow ? t("gymFinder.open", { defaultValue: "Open" }) : t("gymFinder.closed", { defaultValue: "Closed" })}
            </Text>
          </View>
        </View>

        <View style={styles.gymInfoGrid}>
          <GymFact icon={MapPin} label={`${gym.distanceMiles.toFixed(1)} mi`} />
          <GymFact icon={Star} label={typeof gym.rating === "number" ? `${gym.rating} (${gym.reviewCount ?? 0})` : "Not available"} />
          <GymFact icon={Clock3} label={gym.statusLabel ?? "Hours not available"} />
        </View>

        <Text style={styles.gymBestFor}>{gym.bestFor}</Text>
        <View style={styles.amenityRow}>
          {gym.amenities.map((amenity) => (
            <View key={amenity} style={styles.amenityPill}>
              <Text style={styles.amenityText}>{amenity}</Text>
            </View>
          ))}
        </View>
      </Pressable>

      <SecondaryButton onPress={onDirections}>{t("gymFinder.openDirections", { defaultValue: "Open Directions" })}</SecondaryButton>
    </Card>
  );
}

function GymFact({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <View style={styles.gymFact}>
      <Icon color={theme.colors.secondary} size={16} />
      <Text style={styles.gymFactText}>{label}</Text>
    </View>
  );
}

export function CommunityFeedScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [refreshingPosts, setRefreshingPosts] = useState(false);
  const [activeCommunityTab, setActiveCommunityTab] = useState<"posts" | "motivation" | "saved" | "myPosts">("posts");
  const [selectedCategory, setSelectedCategory] = useState<CommunityCategory>("All");
  const [selectedQuoteCategory, setSelectedQuoteCategory] = useState<"all" | QuoteCategory>("all");
  const [composerOpen, setComposerOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [draftCategory, setDraftCategory] = useState<Exclude<CommunityCategory, "All">>("Nutrition");
  const [draftMedia, setDraftMedia] = useState<Array<{uri:string;type:"image"|"video"}>>([]);
  const postPublication = usePostPublicationProgress();
  const postSubmitLock = useRef(false);
  const [composerExpanded, setComposerExpanded] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [feedStatus, setFeedStatus] = useState<string>();
  const [likedQuoteIds, setLikedQuoteIds] = useState<number[]>([]);
  const [savedQuoteIds, setSavedQuoteIds] = useState<number[]>([]);
  const [selectedCommunityItem, setSelectedCommunityItem] = useState<SavedCommunityItem | null>(null);

  const authorName = user?.email?.split("@")[0] || "Peefit Member";
  const filteredPosts = useMemo(() => filterCommunityPosts(posts, selectedCategory), [posts, selectedCategory]);
  const quoteOfDay = useMemo(() => getQuoteOfTheDay(), []);
  const postsWithQuotes = useMemo(() => buildPostsWithInlineQuotes(filteredPosts, QUOTES), [filteredPosts]);
  const filteredQuotes = useMemo(() => {
    if (selectedQuoteCategory === "all") {
      return QUOTES;
    }

    return QUOTES.filter((quote) => quote.category === selectedQuoteCategory);
  }, [selectedQuoteCategory]);
  const userPosts = useMemo(
    () => posts.filter((post) => (user?.id && post.userId === user.id) || post.authorName.toLowerCase() === authorName.toLowerCase()),
    [authorName, posts, user?.id]
  );
  const savedPosts = useMemo(() => posts.filter((post) => post.saved), [posts]);
  const savedQuotes = useMemo(() => QUOTES.filter((quote) => savedQuoteIds.includes(quote.id)), [savedQuoteIds]);
  const savedItems = useMemo<SavedCommunityItem[]>(
    () => [
      ...savedPosts.map((post) => ({ id: `post-${post.id}`, type: "post" as const, post })),
      ...savedQuotes.map((quote) => ({ id: `quote-${quote.id}`, type: "quote" as const, quote }))
    ],
    [savedPosts, savedQuotes]
  );
  const realtimeChannelSuffixRef = useRef(0);

  const loadFeed = useCallback(async (mode: "initial" | "refresh" | "background" = "background") => {
    if (mode === "initial") {
      setLoadingPosts(true);
    }
    if (mode === "refresh") {
      setRefreshingPosts(true);
    }

    try {
      const [nextPosts, quoteEngagement] = await Promise.all([
        loadCommunityPosts(),
        loadQuoteEngagement(user?.id)
      ]);
      setPosts(shuffleCommunityPosts(nextPosts));
      setLikedQuoteIds(quoteEngagement.likedQuoteIds);
      setSavedQuoteIds(quoteEngagement.savedQuoteIds);
    } finally {
      setLoadingPosts(false);
      setRefreshingPosts(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadFeed("initial");
  }, [loadFeed]);

  useEffect(() => {
    if (isAuthBypassEnabled || !supabase || !user?.id) {
      return;
    }

    const communitySupabase = supabase;

    let channel: ReturnType<typeof communitySupabase.channel> | undefined;

    try {
      realtimeChannelSuffixRef.current += 1;
      channel = communitySupabase.channel(`community-feed-${user.id}-${Date.now()}-${realtimeChannelSuffixRef.current}`);
      channel
        .on("postgres_changes", { event: "*", schema: "public", table: "community_posts" }, () => void loadFeed())
        .on("postgres_changes", { event: "*", schema: "public", table: "community_comments" }, () => void loadFeed())
        .on("postgres_changes", { event: "*", schema: "public", table: "community_likes" }, () => void loadFeed());

      void channel.subscribe();
    } catch {
      channel = undefined;
    }

    return () => {
      if (channel) {
        void communitySupabase.removeChannel(channel);
      }
    };
  }, [loadFeed, user?.id]);

  async function handleCreatePost() {
    if (postSubmitLock.current) return;
    const title = draftTitle.trim();
    const body = draftBody.trim();

    if (!title || !body) {
      setFeedStatus("Add a title and a short update before posting.");
      return;
    }

    postSubmitLock.current = true;
    try {
      const nextPosts = await createCommunityPost({
        authorName,
        category: draftCategory,
        title,
        body,
        imageUris: draftMedia.map(item => item.uri),
        mediaTypes: draftMedia.map(item => item.type),
        ...postPublication.start()
      });
      setPosts(shuffleCommunityPosts(nextPosts));
      setDraftTitle("");
      setDraftBody("");
      setDraftMedia([]);
      setComposerOpen(false);
      setComposerExpanded(false);
      setSelectedCategory("All");
      setFeedStatus(supabase && user ? "Posted to the community." : "Posted locally on this device.");
    } catch (error) {
      Alert.alert(chatT("postPublishTitle"), postPublicationErrorMessage(error));
    } finally {
      postSubmitLock.current = false;
      postPublication.finish();
    }
  }

  async function handleAddPostImage(type: "image" | "video" = "image") {
    if (postSubmitLock.current || draftMedia.length >= MAX_POST_MEDIA) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setFeedStatus(t("community.photoPermission", { defaultValue: "Photo access is needed to attach images to posts." }));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: type === "video" ? ["videos"] : ["images"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_POST_MEDIA - draftMedia.length,
      quality: 0.82
    });

    if (result.canceled) {
      return;
    }

    const selected = result.assets.filter(asset => Boolean(asset.uri)).map(asset => ({ uri: asset.uri, type }));
    setDraftMedia((current) => [...current, ...selected].slice(0, MAX_POST_MEDIA));
  }

  async function handleLike(postId: string) {
    setPosts(shuffleCommunityPosts(await toggleCommunityLike(postId)));
  }

  async function handleSave(postId: string) {
    setPosts(shuffleCommunityPosts(await toggleCommunitySave(postId)));
  }

  async function handleQuoteLike(quoteId: number) {
    const next = await toggleQuoteLike(quoteId, user?.id);
    setLikedQuoteIds(next.likedQuoteIds);
    setSavedQuoteIds(next.savedQuoteIds);
  }

  async function handleQuoteSave(quoteId: number) {
    const next = await toggleQuoteSave(quoteId, user?.id);
    setLikedQuoteIds(next.likedQuoteIds);
    setSavedQuoteIds(next.savedQuoteIds);
  }

  async function handleSharePost(post: CommunityPost) {
    await Share.share({
      title: post.title,
      message: `${post.title}\n\n${post.body}\n\nShared from Peefit`
    });
  }

  async function handleShareQuote(quote: MotivationQuote) {
    await trackQuoteShare(quote.id);
    const quoteText = t(`quotes.${quote.id}`, { defaultValue: quote.text });
    await Share.share({
      title: t("community.motivationShareTitle", { defaultValue: "Peefit Motivation" }),
      message: `"${quoteText}" - ${quote.author}\n\n${t("community.sharedFromPeefit", { defaultValue: "Shared from Peefit" })}`
    });
  }

  async function handleAddComment(postId: string) {
    const text = commentDrafts[postId]?.trim();
    if (!text) {
      return;
    }

    setPosts(shuffleCommunityPosts((await addCommunityComment(postId, authorName, text)).posts));
    setCommentDrafts((current) => ({
      ...current,
      [postId]: ""
    }));
  }

  function closeComposer() {
    if (postSubmitLock.current) return;
    setComposerOpen(false);
    setComposerExpanded(false);
  }

  return (
    <AppScreen scroll={false} contentStyle={styles.communityShell}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.communityScreen}
        refreshControl={<RefreshControl refreshing={refreshingPosts} onRefresh={() => void loadFeed("refresh")} tintColor="#cebdff" />}
      >
        <View style={styles.communityTopBar}>
          <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.communityGlassIcon}>
            <ChevronLeft color="#cebdff" size={21} />
          </Pressable>
          <View style={styles.communityBrandRow}>
            <View style={styles.communityAppAvatar}>
              <Text style={styles.communityAppAvatarText}>F</Text>
            </View>
            <Text style={styles.communityBrand}>{t("appName")}</Text>
          </View>
          <View style={styles.communityTopActions}>
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Notifications")} style={styles.communityGlassIcon}>
              <Bell color="#cebdff" size={20} />
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Settings")} style={styles.communityGlassIcon}>
              <Settings color="#cebdff" size={20} />
            </Pressable>
          </View>
        </View>

        <View style={styles.communityHeaderBlock}>
          <Text style={styles.communityTitle}>{t("community.title")}</Text>
          <Text style={styles.communitySubtitle}>{t("community.subtitle")}</Text>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.communityFilters}>
          {communityTabs.map((tab) => {
            const selected = activeCommunityTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                accessibilityRole="button"
                onPress={() => setActiveCommunityTab(tab.id)}
                style={[styles.communityFilterPill, selected && styles.communityFilterPillActive]}
              >
                <Text style={[styles.communityFilterText, selected && styles.communityFilterTextActive]}>{tab.icon} {t(`community.tabs.${tab.id}`, { defaultValue: tab.label })}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {feedStatus ? <Text style={styles.communityStatusText}>{feedStatus}</Text> : null}

        {loadingPosts ? (
          <View style={styles.communityEmptyCard}>
            <ActivityIndicator color="#cebdff" />
            <Text style={styles.communityEmptyText}>{t("community.loadingPosts", { defaultValue: "Loading community posts..." })}</Text>
          </View>
        ) : null}

        {!loadingPosts ? (
          <View style={styles.communityPostStack}>
            {activeCommunityTab === "posts" ? (
              <>
                <QuoteHeroCard quote={quoteOfDay} saved={savedQuoteIds.includes(quoteOfDay.id)} liked={likedQuoteIds.includes(quoteOfDay.id)} onLike={() => handleQuoteLike(quoteOfDay.id)} onSave={() => handleQuoteSave(quoteOfDay.id)} onShare={() => handleShareQuote(quoteOfDay)} />
                <Text style={styles.communitySectionTitle}>{t("community.communityPosts", { defaultValue: "Community posts" })}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.communityFilters}>
                  {communityCategories.map((category) => {
                    const selected = selectedCategory === category;
                    return (
                      <Pressable
                        key={category}
                        accessibilityRole="button"
                        onPress={() => setSelectedCategory(category)}
                        style={[styles.communityFilterPill, selected && styles.communityFilterPillActive]}
                      >
                        <Text style={[styles.communityFilterText, selected && styles.communityFilterTextActive]}>{t(getCommunityCategoryKey(category), { defaultValue: category })}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                {postsWithQuotes.length ? postsWithQuotes.map((item) => item.type === "post" ? (
                  <CommunityPostCard
                    key={item.id}
                    post={item.post}
                    commentDraft={commentDrafts[item.post.id] ?? ""}
                    onCommentDraftChange={(text) => setCommentDrafts((current) => ({ ...current, [item.post.id]: text }))}
                    onLike={() => handleLike(item.post.id)}
                    onSave={() => handleSave(item.post.id)}
                    onShare={() => handleSharePost(item.post)}
                    onAddComment={() => handleAddComment(item.post.id)}
                  />
                ) : (
                  <QuoteCard
                    key={item.id}
                    quote={item.quote}
                    saved={savedQuoteIds.includes(item.quote.id)}
                    liked={likedQuoteIds.includes(item.quote.id)}
                    onLike={() => handleQuoteLike(item.quote.id)}
                    onSave={() => handleQuoteSave(item.quote.id)}
                    onShare={() => handleShareQuote(item.quote)}
                  />
                )) : (
                  <CommunityEmptyState text={t("community.noCategoryPosts", { defaultValue: "No posts in this category yet. Start the conversation with a quick update." })} />
                )}
              </>
            ) : null}

            {activeCommunityTab === "motivation" ? (
              <>
                <Text style={styles.communitySectionTitle}>{t("community.motivationalQuotes", { defaultValue: "Motivational quotes" })}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.communityFilters}>
                  {quoteCategories.map((category) => {
                    const selected = selectedQuoteCategory === category.id;
                    return (
                      <Pressable
                        key={category.id}
                        accessibilityRole="button"
                        onPress={() => setSelectedQuoteCategory(category.id)}
                        style={[styles.communityFilterPill, selected && styles.communityFilterPillActive]}
                      >
                        <Text style={[styles.communityFilterText, selected && styles.communityFilterTextActive]}>{category.icon} {t(`community.quoteCategories.${category.id}`, { defaultValue: category.label })}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                {filteredQuotes.map((quote) => (
                  <QuoteCard key={quote.id} quote={quote} saved={savedQuoteIds.includes(quote.id)} liked={likedQuoteIds.includes(quote.id)} onLike={() => handleQuoteLike(quote.id)} onSave={() => handleQuoteSave(quote.id)} onShare={() => handleShareQuote(quote)} />
                ))}
              </>
            ) : null}

            {activeCommunityTab === "saved" ? (
              <>
                <Text style={styles.communitySectionTitle}>{t("community.savedItemsCount", { count: savedItems.length, defaultValue: `${savedItems.length} saved items` })}</Text>
                {savedItems.length ? (
                  <View style={styles.communitySavedGrid}>
                    {savedItems.map((item) => (
                      <SavedCommunityCard
                        key={item.id}
                        item={item}
                        liked={item.type === "post" ? item.post.liked : likedQuoteIds.includes(item.quote.id)}
                        onOpen={() => setSelectedCommunityItem(item)}
                        onLike={() => {
                          if (item.type === "post") {
                            void handleLike(item.post.id);
                          } else {
                            void handleQuoteLike(item.quote.id);
                          }
                        }}
                        onShare={() => {
                          if (item.type === "post") {
                            void handleSharePost(item.post);
                          } else {
                            void handleShareQuote(item.quote);
                          }
                        }}
                        onSave={() => {
                          if (item.type === "post") {
                            void handleSave(item.post.id);
                          } else {
                            void handleQuoteSave(item.quote.id);
                          }
                        }}
                      />
                    ))}
                  </View>
                ) : (
                  <CommunityEmptyState text={t("community.savedEmpty", { defaultValue: "Save posts and quotes you love. They will appear here." })} />
                )}
              </>
            ) : null}

            {activeCommunityTab === "myPosts" ? (
              <>
                <Text style={styles.communitySectionTitle}>{t("community.myPostsCount", { count: userPosts.length, defaultValue: `My Posts (${userPosts.length})` })}</Text>
                {userPosts.length ? userPosts.map((post) => (
                  <CommunityPostCard
                    key={post.id}
                    post={post}
                    commentDraft={commentDrafts[post.id] ?? ""}
                    onCommentDraftChange={(text) => setCommentDrafts((current) => ({ ...current, [post.id]: text }))}
                    onLike={() => handleLike(post.id)}
                    onSave={() => handleSave(post.id)}
                    onShare={() => handleSharePost(post)}
                    onAddComment={() => handleAddComment(post.id)}
                  />
                )) : (
                  <View style={styles.communityEmptyCard}>
                    <Text style={styles.communityEmptyText}>{t("community.noMyPosts", { defaultValue: "You have not posted yet. Share a recipe, workout win, or motivation note with the community." })}</Text>
                    <PrimaryButton onPress={() => setComposerOpen(true)}>{t("community.createPost")}</PrimaryButton>
                  </View>
                )}
              </>
            ) : null}
          </View>
        ) : null}

        <View style={styles.communitySafetyCard}>
          <ShieldAlert color="#cebdff" size={20} />
          <Text style={styles.communitySafetyText}>{t("community.safetyNote", { defaultValue: "Public community launch will add reporting, moderation, and privacy controls." })}</Text>
        </View>

        <View style={styles.communityBottomSpace} />
      </ScrollView>

      <Pressable accessibilityRole="button" onPress={() => setComposerOpen((open) => !open)} style={({ pressed }) => [styles.communityFab, pressed && styles.communityFabPressed]}>
        <Plus color="#ffffff" size={18} strokeWidth={3} />
      </Pressable>

      <Modal transparent animationType="slide" visible={composerOpen} onRequestClose={closeComposer}>
        <View style={styles.communityModalOverlay}>
          <View style={[styles.communityModalCard, composerExpanded && styles.communityModalCardExpanded]}>
            <View style={styles.communityModalHandle} />
            <View style={styles.communityModalHeader}>
              <Text style={styles.communityModalTitle}>{t("community.createPost")}</Text>
              <View style={styles.communityModalHeaderActions}>
                <DrawerResizeButton expanded={composerExpanded} onPress={() => setComposerExpanded((expanded) => !expanded)} style={styles.communityModalIconButton} />
                <DrawerCloseButton onPress={closeComposer} style={styles.communityModalIconButton} />
              </View>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.communityComposerCategories}>
              {communityCategories.filter((category) => category !== "All").map((category) => (
                <Pressable
                  key={category}
                  accessibilityRole="button"
                  onPress={() => setDraftCategory(category)}
                  style={[styles.communityMiniPill, draftCategory === category && styles.communityMiniPillActive]}
                >
                  <Text style={[styles.communityMiniPillText, draftCategory === category && styles.communityMiniPillTextActive]}>{t(getCommunityCategoryKey(category), { defaultValue: category })}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <TextInput
              editable={!postPublication.status}
              value={draftTitle}
              onChangeText={setDraftTitle}
              placeholder={t("community.postTitlePlaceholder", { defaultValue: "Post title" })}
              placeholderTextColor="rgba(203,195,215,0.52)"
              style={styles.communityDarkInput}
            />
            <TextInput
              multiline
              editable={!postPublication.status}
              value={draftBody}
              onChangeText={setDraftBody}
              placeholder={t("community.postPlaceholder")}
              placeholderTextColor="rgba(203,195,215,0.52)"
              style={[styles.communityDarkInput, styles.communityDarkBodyInput, composerExpanded && styles.communityDarkBodyInputExpanded]}
            />
            <View style={styles.communityImageComposer}>
              <SecondaryButton disabled={Boolean(postPublication.status) || draftMedia.length >= MAX_POST_MEDIA} onPress={() => void handleAddPostImage("image")}>
                {t("community.addImages", { defaultValue: "Add Images" })}
              </SecondaryButton>
              <SecondaryButton disabled={Boolean(postPublication.status) || draftMedia.length >= MAX_POST_MEDIA} onPress={() => void handleAddPostImage("video")}>{t("community.addVideo", { defaultValue: "Video" })}</SecondaryButton>
              <PostPublicationProgress status={postPublication.status} cancel={postPublication.cancel} />
              {draftMedia.length ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.communityImagePreviewRow}>
                  {draftMedia.map((item, index) => (
                    <View key={item.uri + index} style={styles.communityComposerImagePreview}>
                      {item.type === "image" ? <RNImage source={{ uri: item.uri }} resizeMode="cover" style={styles.communityComposerImagePreviewImage} /> : <Text style={{color:"#cebdff"}}>{t("community.addVideo", {defaultValue:"Video"})}</Text>}
                      <Pressable accessibilityRole="button" disabled={Boolean(postPublication.status)} onPress={() => setDraftMedia((current) => current.filter((_, i) => i !== index))} style={styles.communityComposerImageRemove}>
                        <Text style={styles.communityComposerImageRemoveText}>x</Text>
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              ) : null}
            </View>
            <View style={styles.communityModalActions}>
              <SecondaryButton onPress={closeComposer} style={styles.communityModalButton}>
                {t("common.cancel")}
              </SecondaryButton>
              <PrimaryButton disabled={Boolean(postPublication.status)} onPress={handleCreatePost} style={styles.communityModalButton}>
                {t("community.post")}
              </PrimaryButton>
            </View>
          </View>
        </View>
      </Modal>

      <Modal transparent animationType="slide" visible={Boolean(selectedCommunityItem)} onRequestClose={() => setSelectedCommunityItem(null)}>
        <View style={styles.communityModalOverlay}>
          <View style={[styles.communityModalCard, styles.communityDetailModalCard]}>
            <View style={styles.communityModalHandle} />
            <View style={styles.communityModalHeader}>
              <Text style={styles.communityModalTitle}>{selectedCommunityItem?.type === "quote" ? t("community.savedQuote", { defaultValue: "Saved Quote" }) : t("community.savedPost", { defaultValue: "Saved Post" })}</Text>
              <DrawerCloseButton onPress={() => setSelectedCommunityItem(null)} style={styles.communityModalIconButton} />
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.communityDetailModalScroll}>
              {selectedCommunityItem?.type === "post" ? (
                <CommunityPostCard
                  post={selectedCommunityItem.post}
                  commentDraft={commentDrafts[selectedCommunityItem.post.id] ?? ""}
                  onCommentDraftChange={(text) => setCommentDrafts((current) => ({ ...current, [selectedCommunityItem.post.id]: text }))}
                  onLike={() => handleLike(selectedCommunityItem.post.id)}
                  onSave={() => handleSave(selectedCommunityItem.post.id)}
                  onShare={() => handleSharePost(selectedCommunityItem.post)}
                  onAddComment={() => handleAddComment(selectedCommunityItem.post.id)}
                />
              ) : null}
              {selectedCommunityItem?.type === "quote" ? (
                <QuoteCard
                  quote={selectedCommunityItem.quote}
                  saved={savedQuoteIds.includes(selectedCommunityItem.quote.id)}
                  liked={likedQuoteIds.includes(selectedCommunityItem.quote.id)}
                  onLike={() => handleQuoteLike(selectedCommunityItem.quote.id)}
                  onSave={() => handleQuoteSave(selectedCommunityItem.quote.id)}
                  onShare={() => handleShareQuote(selectedCommunityItem.quote)}
                />
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>

    </AppScreen>
  );
}

function CommunityPostCard({
  post,
  commentDraft,
  onCommentDraftChange,
  onLike,
  onSave,
  onShare,
  onAddComment
}: {
  post: CommunityPost;
  commentDraft: string;
  onCommentDraftChange: (text: string) => void;
  onLike: () => void;
  onSave: () => void;
  onShare: () => void;
  onAddComment: () => void;
}) {
  const { t } = useTranslation();
  const latestComment = post.comments.at(-1);

  return (
    <View style={styles.communityPostCardDark}>
      <View style={styles.communityPostHeaderDark}>
        <View style={styles.communityAuthorRow}>
          <View style={styles.communityAvatarDark}>
            {post.avatarUrl ? (
              <RNImage source={{ uri: post.avatarUrl }} resizeMode="cover" style={styles.communityAvatarImage} />
            ) : (
              <Text style={styles.communityAvatarTextDark}>{getFruitEmoji(post.authorName)}</Text>
            )}
          </View>
          <View style={styles.communityAuthorCopy}>
            <Text style={styles.communityAuthorName}>{post.authorName}</Text>
            <Text style={styles.communityPostMeta}>{t("community.timeAgo", { time: formatCommunityTime(post.createdAt), defaultValue: "{{time}} ago" })}</Text>
          </View>
        </View>
        <View style={[styles.communityCategoryBadge, { borderColor: `${post.accentColor}66`, backgroundColor: `${post.accentColor}24` }]}>
          <Text style={[styles.communityCategoryText, { color: post.accentColor }]}>{t(getCommunityCategoryKey(post.category), { defaultValue: post.category })}</Text>
        </View>
      </View>

      <View>
        <Text style={[styles.communityPostTitleDark, post.category === "Motivation" && styles.communityQuoteTitle]}>
          {post.category === "Motivation" ? `"${post.title}"` : post.title}
        </Text>
        <Text style={styles.communityPostBodyDark}>{post.body}</Text>
      </View>

      {post.imageUrl ? (
        <View style={[styles.communityPostImageFrame, post.imageTall && styles.communityPostImageFrameTall]}>
          <RNImage source={{ uri: post.imageUrl }} resizeMode="cover" style={styles.communityPostImage} />
        </View>
      ) : null}

      {latestComment ? (
        <View style={styles.communityCommentPreviewDark}>
          <Text style={styles.communityCommentAuthorDark}>{latestComment.authorName}</Text>
          <Text style={styles.communityCommentTextDark}>{latestComment.text}</Text>
        </View>
      ) : null}

      <View style={styles.communityReactionRowDark}>
        <View style={styles.communityReactionLeft}>
          <Pressable accessibilityRole="button" onPress={onLike} style={styles.communityReactionButtonDark}>
            <Heart color={post.liked ? "#cebdff" : "rgba(231,224,238,0.62)"} size={18} fill={post.liked ? "#cebdff" : "transparent"} />
            <Text style={[styles.communityReactionTextDark, post.liked && styles.communityReactionTextActiveDark]}>{formatCommunityCount(post.likes)}</Text>
          </Pressable>
          <View style={styles.communityReactionButtonDark}>
            <MessageCircle color="rgba(231,224,238,0.62)" size={18} />
            <Text style={styles.communityReactionTextDark}>{post.comments.length}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={onShare} style={styles.communityReactionButtonDark}>
            <Share2 color="rgba(231,224,238,0.62)" size={18} />
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" onPress={onSave} style={styles.communitySaveButtonDark}>
          <Bookmark color={post.saved ? "#cebdff" : "rgba(231,224,238,0.62)"} size={18} fill={post.saved ? "#cebdff" : "transparent"} />
        </Pressable>
      </View>

      <View style={styles.communityCommentComposerDark}>
        <TextInput
          value={commentDraft}
          onChangeText={onCommentDraftChange}
          placeholder={t("community.addSupportiveComment", { defaultValue: "Add a supportive comment..." })}
          placeholderTextColor="rgba(203,195,215,0.48)"
          style={styles.communityCommentInputDark}
        />
        <Pressable accessibilityRole="button" onPress={onAddComment} style={styles.communityCommentSendDark}>
          <Send color="#ffffff" size={15} />
        </Pressable>
      </View>
    </View>
  );
}

function QuoteHeroCard({
  quote,
  liked,
  saved,
  onLike,
  onSave,
  onShare
}: {
  quote: MotivationQuote;
  liked: boolean;
  saved: boolean;
  onLike: () => void;
  onSave: () => void;
  onShare: () => void;
}) {
  const { t } = useTranslation();

  return (
    <View style={styles.communityQuoteHero}>
      <RNImage source={{ uri: quote.image }} resizeMode="cover" style={styles.communityQuoteImage} />
      <View style={styles.communityQuoteOverlay} />
      <View style={styles.communityQuoteHeroContent}>
        <Text style={styles.communityQuoteBadge}>{t("community.quoteOfTheDay", { defaultValue: "Quote of the Day" })}</Text>
        <Text style={styles.communityQuoteHeroText}>"{t(`quotes.${quote.id}`, { defaultValue: quote.text })}"</Text>
        <Text style={styles.communityQuoteAuthor}>- {quote.author}</Text>
        <QuoteActionRow liked={liked} saved={saved} onLike={onLike} onSave={onSave} onShare={onShare} />
      </View>
    </View>
  );
}

function QuoteCard({
  quote,
  liked,
  saved,
  onLike,
  onSave,
  onShare
}: {
  quote: MotivationQuote;
  liked: boolean;
  saved: boolean;
  onLike: () => void;
  onSave: () => void;
  onShare: () => void;
}) {
  const { t } = useTranslation();
  const category = quoteCategories.find((item) => item.id === quote.category);

  return (
    <View style={styles.communityQuoteCard}>
      <RNImage source={{ uri: quote.image }} resizeMode="cover" style={styles.communityQuoteCardImage} />
      <View style={styles.communityQuoteCardOverlay} />
      <View style={styles.communityQuoteCardContent}>
        <Text style={styles.communityQuoteBadge}>{category?.icon} {t(`community.quoteCategories.${category?.id ?? quote.category}`, { defaultValue: category?.label ?? quote.category })}</Text>
        <Text style={styles.communityQuoteText}>"{t(`quotes.${quote.id}`, { defaultValue: quote.text })}"</Text>
        <Text style={styles.communityQuoteAuthor}>- {quote.author}</Text>
      </View>
      <QuoteActionRow liked={liked} saved={saved} onLike={onLike} onSave={onSave} onShare={onShare} />
    </View>
  );
}

function QuoteActionRow({
  liked,
  saved,
  onLike,
  onSave,
  onShare
}: {
  liked: boolean;
  saved: boolean;
  onLike: () => void;
  onSave: () => void;
  onShare: () => void;
}) {
  const { t } = useTranslation();

  return (
    <View style={styles.communityQuoteActions}>
      <View style={styles.communityReactionLeft}>
        <Pressable accessibilityRole="button" onPress={onLike} style={styles.communityReactionButtonDark}>
          <Heart color={liked ? "#ffb3b0" : "rgba(255,255,255,0.72)"} fill={liked ? "#ffb3b0" : "transparent"} size={18} />
          <Text style={styles.communityReactionTextDark}>{liked ? t("community.liked", { defaultValue: "Liked" }) : t("community.like", { defaultValue: "Like" })}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onShare} style={styles.communityReactionButtonDark}>
          <Share2 color="rgba(255,255,255,0.72)" size={18} />
          <Text style={styles.communityReactionTextDark}>{t("community.share", { defaultValue: "Share" })}</Text>
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" onPress={onSave} style={styles.communitySaveButtonDark}>
        <Bookmark color={saved ? "#cebdff" : "rgba(255,255,255,0.72)"} fill={saved ? "#cebdff" : "transparent"} size={18} />
      </Pressable>
    </View>
  );
}

function SavedCommunityCard({
  item,
  liked,
  onOpen,
  onLike,
  onShare,
  onSave
}: {
  item: SavedCommunityItem;
  liked: boolean;
  onOpen: () => void;
  onLike: () => void;
  onShare: () => void;
  onSave: () => void;
}) {
  const { t } = useTranslation();
  const isQuote = item.type === "quote";
  const imageUrl = isQuote ? item.quote.image : item.post.imageUrl;
  const title = isQuote ? t(`quotes.${item.quote.id}`, { defaultValue: item.quote.text }) : item.post.title;
  const category = isQuote ? item.quote.category.replace("_", " ") : item.post.category;

  return (
    <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => [styles.communitySavedCard, pressed && styles.communitySavedCardPressed]}>
      {imageUrl ? (
        <RNImage source={{ uri: imageUrl }} resizeMode="cover" style={styles.communitySavedCardImage} />
      ) : (
        <View style={styles.communitySavedCardPlaceholder}>
          <Text style={styles.communitySavedCardEmoji}>{isQuote ? "💡" : "✍️"}</Text>
        </View>
      )}
      <View style={styles.communitySavedCardInfo}>
        <Text numberOfLines={2} style={styles.communitySavedCardTitle}>{isQuote ? `"${title}"` : title}</Text>
        <Text style={styles.communitySavedCardCategory}>{isQuote ? t(`community.quoteCategories.${item.quote.category}`, { defaultValue: category }) : t(getCommunityCategoryKey(item.post.category), { defaultValue: category })}</Text>
      </View>
      <View style={styles.communitySavedCardActions}>
        <Pressable accessibilityRole="button" onPress={(event) => { event.stopPropagation(); onLike(); }} style={styles.communitySavedCardAction}>
          <Heart color={liked ? "#ffb3b0" : "rgba(255,255,255,0.72)"} fill={liked ? "#ffb3b0" : "transparent"} size={15} />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={(event) => { event.stopPropagation(); onShare(); }} style={styles.communitySavedCardAction}>
          <Share2 color="rgba(255,255,255,0.72)" size={15} />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={(event) => { event.stopPropagation(); onSave(); }} style={styles.communitySavedCardAction}>
          <Bookmark color="#cebdff" fill="#cebdff" size={15} />
        </Pressable>
      </View>
    </Pressable>
  );
}

function CommunityEmptyState({ text }: { text: string }) {
  return (
    <View style={styles.communityEmptyCard}>
      <Text style={styles.communityEmptyText}>{text}</Text>
    </View>
  );
}

function getCommunityCategoryKey(category: CommunityCategory) {
  const keys: Record<CommunityCategory, string> = {
    All: "community.all",
    Recipes: "community.recipes",
    Workouts: "community.workouts",
    Nutrition: "community.nutrition",
    Motivation: "community.motivation",
    General: "community.general"
  };
  return keys[category];
}

function formatCommunityCount(value: number) {
  if (value >= 1000) {
    return `${Number.parseFloat((value / 1000).toFixed(1))}k`;
  }

  return `${value}`;
}

function buildPostsWithInlineQuotes(posts: CommunityPost[], quotes: MotivationQuote[]): CommunityFeedItem[] {
  if (!posts.length) {
    return [];
  }

  const selectedQuotes = [...quotes].sort(() => Math.random() - 0.5).slice(0, 3);
  const items: CommunityFeedItem[] = [];
  let quoteIndex = 0;
  let postsSinceQuote = 0;
  let nextQuoteInterval = getQuoteInsertInterval();

  posts.forEach((post) => {
    items.push({ id: `post-${post.id}`, type: "post", post });
    postsSinceQuote += 1;

    if (postsSinceQuote >= nextQuoteInterval && quoteIndex < selectedQuotes.length) {
      const quote = selectedQuotes[quoteIndex];
      items.push({ id: `quote-${quote.id}-${quoteIndex}`, type: "quote", quote });
      quoteIndex += 1;
      postsSinceQuote = 0;
      nextQuoteInterval = getQuoteInsertInterval();
    }
  });

  return items;
}

function getQuoteInsertInterval() {
  return 3 + Math.floor(Math.random() * 3);
}

function shuffleCommunityPosts(posts: CommunityPost[]) {
  return [...posts].sort(() => Math.random() - 0.5);
}

export function SettingsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t, i18n } = useTranslation();
  const auth = useAuth();
  const { user } = auth;
  const { profile } = useProfile();
  const { isDark, setThemePreference } = useFitAITheme();
  const [fontsLoaded] = useFonts({ Manrope: Manrope_400Regular, ManropeBold: Manrope_700Bold, ManropeExtraBold: Manrope_800ExtraBold, BeVietnamPro: BeVietnamPro_400Regular, BeVietnamProBold: BeVietnamPro_700Bold });
  const [preferences, setPreferences] = useState<AppPreferences>(defaultPreferences);
  const [loadingPreferences, setLoadingPreferences] = useState(true);
  const [reminderStatus, setReminderStatus] = useState<LocalReminderStatus>();
  const [syncingReminders, setSyncingReminders] = useState(false);
  const [healthSyncStatus, setHealthSyncStatus] = useState<HealthSyncStatus>();
  const [syncingHealth, setSyncingHealth] = useState(false);
  const [accountLoading, setAccountLoading] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [signOutModalVisible, setSignOutModalVisible] = useState(false);
  const [settingsStatus, setSettingsStatus] = useState<string | undefined>();
  const [voiceSettingsVisible, setVoiceSettingsVisible] = useState(false);
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(voiceService.getSettings());
  const { settings: privacySettings, updateSettings: updatePrivacySettings } = usePrivacySettings(user?.id);
  const [privacyPicker, setPrivacyPicker] = useState<"post" | "story" | null>(null);

  useEffect(() => {
    let active = true;

    async function hydratePreferences() {
      try {
        const storedPreferences = await loadPreferences();
        const [localReminderStatus, localHealthSyncStatus] = await Promise.all([
          getLocalReminderStatus(),
          loadHealthSyncStatus(storedPreferences)
        ]);
        if (active) {
          setPreferences(storedPreferences);
          setReminderStatus(localReminderStatus);
          setHealthSyncStatus(localHealthSyncStatus);
          setVoiceSettings(await voiceService.loadSettings());
        }
      } finally {
        if (active) {
          setLoadingPreferences(false);
        }
      }
    }

    void hydratePreferences();

    return () => {
      active = false;
    };
  }, []);

  async function updatePreferences(
    nextPreferences: AppPreferences,
    options: { syncReminders?: boolean; requestReminderPermission?: boolean } = {}
  ) {
    setPreferences(nextPreferences);
    await savePreferences(nextPreferences);

    if (nextPreferences.language !== preferences.language) {
      await changeAppLanguage(nextPreferences.language);
    }

    if (options.syncReminders) {
      setSyncingReminders(true);
      const nextReminderStatus = await syncLocalReminders(nextPreferences, {
        requestPermission: options.requestReminderPermission,
        userId: user?.id,
        stepGoal: profile.dailyStepGoal
      });
      setReminderStatus(nextReminderStatus);
      setSyncingReminders(false);
      setSettingsStatus(nextReminderStatus.message);
      return;
    }

    const nextHealthSyncStatus = await loadHealthSyncStatus(nextPreferences);
    setHealthSyncStatus(nextHealthSyncStatus);
    setSettingsStatus(t("settings.preferencesSaved", { defaultValue: "Preferences saved on this device." }));
  }

  async function handleResetPreferences() {
    const nextPreferences = await resetPreferences();
    await changeAppLanguage(nextPreferences.language);
    setPreferences(nextPreferences);
    const [nextReminderStatus, nextHealthSyncStatus] = await Promise.all([
      syncLocalReminders(nextPreferences, {
        userId: user?.id,
        stepGoal: profile.dailyStepGoal
      }),
      resetHealthPreviewData(nextPreferences)
    ]);
    setReminderStatus(nextReminderStatus);
    setHealthSyncStatus(nextHealthSyncStatus);
    setSettingsStatus(t("settings.preferencesReset", { defaultValue: "Preferences reset to defaults." }));
  }

  function setPreference<K extends keyof AppPreferences>(key: K, value: AppPreferences[K]) {
    const nextPreferences: AppPreferences = {
      ...preferences,
      [key]: value
    };
    const isReminderPreference = key === "dailyStepReminders" || key === "workoutReminders" || key === "mealReminders" || key === "mealReminderTime" || key === "workoutReminderTime";
    const isHealthPreference = key === "healthKitEnabled" || key === "healthConnectEnabled";

    if (isHealthPreference && value === true) {
      nextPreferences.healthKitEnabled = key === "healthKitEnabled";
      nextPreferences.healthConnectEnabled = key === "healthConnectEnabled";
    }

    void updatePreferences(nextPreferences, {
      syncReminders: isReminderPreference,
      requestReminderPermission: isReminderPreference && value === true
    });
  }

  async function handleSyncReminders() {
    setSyncingReminders(true);
    const nextReminderStatus = await syncLocalReminders(preferences, {
      requestPermission: true,
      userId: user?.id,
      stepGoal: profile.dailyStepGoal
    });
    setReminderStatus(nextReminderStatus);
    setSettingsStatus(nextReminderStatus.message);
    setSyncingReminders(false);
  }

  async function handleCancelReminders() {
    setSyncingReminders(true);
    const nextReminderStatus = await cancelLocalReminders();
    setReminderStatus(nextReminderStatus);
    setSettingsStatus(nextReminderStatus.message);
    setSyncingReminders(false);
  }

  async function handleSyncPreviewHealth() {
    setSyncingHealth(true);
    const nextHealthSyncStatus = await syncPreviewHealthData(preferences, user?.id);
    setHealthSyncStatus(nextHealthSyncStatus);
    setSettingsStatus(nextHealthSyncStatus.message);
    setSyncingHealth(false);
  }

  async function handleResetHealthPreview() {
    setSyncingHealth(true);
    const nextHealthSyncStatus = await resetHealthPreviewData(preferences);
    setHealthSyncStatus(nextHealthSyncStatus);
    setSettingsStatus(t("settings.healthPreviewReset", { defaultValue: "Health preview data reset." }));
    setSyncingHealth(false);
  }

  async function handleSignOut() {
    setAccountLoading(true);
    try {
      await auth.signOut();
      setSignOutModalVisible(false);
    } finally {
      setAccountLoading(false);
    }
  }

  async function handleDeleteAccount() {
    setAccountLoading(true);
    try {
      await auth.deleteAccount();
      setDeleteModalVisible(false);
    } catch (accountError) {
      setSettingsStatus(accountError instanceof Error ? accountError.message : t("settings.deleteAccountFailed", { defaultValue: "Failed to delete account. Please try again." }));
    } finally {
      setAccountLoading(false);
    }
  }

  async function handleVoiceSettingsChange(patch: Partial<VoiceSettings>) {
    const nextSettings = await voiceService.updateSettings(patch);
    setVoiceSettings(nextSettings);
    setSettingsStatus(t("voice.saved", { defaultValue: "Voice preferences saved on this device." }));
  }

  if (!fontsLoaded) {
    return <AppScreen scroll={false} contentStyle={styles.settingsContainer}><View style={styles.settingsLoadingCard}><ActivityIndicator color={settingsLightColors.accent} /><Text style={styles.settingsStatusText}>Loading settings...</Text></View></AppScreen>;
  }

  return (
    <AppScreen scroll={false} contentStyle={styles.settingsContainer}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.settingsScrollContent}>
        <View style={styles.settingsHeader}>
          <View style={styles.settingsHeaderLeft}>
            <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [styles.settingsBackButton, pressed && styles.settingsPressed]}>
              <ChevronLeft color={settingsLightColors.textSecondary} size={24} />
            </Pressable>
            <Text style={styles.settingsHeaderTitle}>{t("settings.title")}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t("notifications.title", { defaultValue: "Notifications" })} onPress={() => navigation.navigate("Notifications")} style={({ pressed }) => [styles.settingsBackButton, pressed && styles.settingsPressed]}>
            <Bell color={settingsLightColors.textSecondary} size={20} />
          </Pressable>
        </View>

        {loadingPreferences ? (
          <View style={styles.settingsLoadingCard}>
            <ActivityIndicator color={settingsLightColors.accent} />
            <Text style={styles.settingsStatusText}>{t("common.loadingPreferences")}</Text>
          </View>
        ) : null}

        {settingsStatus ? (
          <View style={styles.settingsNoticeCard}>
            <Sparkles color={settingsLightColors.accent} size={17} />
            <Text style={styles.settingsStatusText}>{settingsStatus}</Text>
          </View>
        ) : null}

        <SettingsSection title={t("settings.sections.preferences")}>
          <SettingsToggleItem
            tone="blue"
            icon={isDark ? Moon : Sun}
            label={t("settings.darkMode")}
            subtitle={t("settings.darkModeSubtitle", { defaultValue: "Off uses light theme across the app. On uses dark theme across the app." })}
            value={isDark}
            onValueChange={(value) => {
              void setThemePreference(value ? "dark" : "light");
            }}
          />
          <SettingsLanguagePicker
            tone="purple"
            label={t("settings.language")}
            value={preferences.language}
            onSelect={(language) => setPreference("language", language)}
          />
          <View style={styles.settingsPreferenceItem}>
            <View style={styles.settingsPreferenceLeft}>
              <View style={[styles.settingsIconWrap, styles.settingsIconGreen]}>
                <Scale color={settingsLightColors.success} size={20} />
              </View>
              <View style={styles.settingsPreferenceCopy}>
                <Text style={styles.settingsPreferenceLabel}>{t("settings.units")}</Text>
                <Text style={styles.settingsPreferenceSubtitle}>{t("settings.unitsSubtitle", { defaultValue: "Metric or Imperial" })}</Text>
              </View>
            </View>
            <View style={styles.settingsUnitToggle}>
              {unitOptions.map((units) => (
                <Pressable
                  key={units}
                  accessibilityRole="button"
                  accessibilityState={{ selected: preferences.units === units }}
                  onPress={() => setPreference("units", units)}
                  style={({ pressed }) => [styles.settingsUnitButton, preferences.units === units && styles.settingsUnitButtonActive, pressed && styles.settingsPressed]}
                >
                  <Text style={[styles.settingsUnitText, preferences.units === units && styles.settingsUnitTextActive]}>{units}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          <SettingsToggleItem tone="orange" icon={Bell} label={t("settings.dailyStepRecap")} subtitle={t("settings.dailyStepRecapSubtitle")} value={preferences.dailyStepReminders} onValueChange={(value) => setPreference("dailyStepReminders", value)} />
        </SettingsSection>

        <SettingsSection title={t("settings.progressAnalytics", { defaultValue: "Progress / Analytics" })}>
          <SettingsMenuItem
            tone="purple"
            icon={PieChart}
            label={t("settings.progressAnalytics", { defaultValue: "Progress / Analytics" })}
            subtitle={t("settings.progressAnalyticsSubtitle", { defaultValue: "Open your calories, activity, nutrition, hydration, and workout trends." })}
            onPress={() => navigation.navigate("Progress")}
          />
        </SettingsSection>

        <SettingsSection title={chatT("manageInterests")}><SettingsMenuItem tone="purple" icon={Sparkles} label={chatT("manageInterests")} onPress={() => navigation.navigate("ManageInterests")} /></SettingsSection>

        <SettingsSection title="Privacy & audience">
          <SettingsMenuItem tone="purple" icon={LockKeyhole} label="Profile visibility" subtitle="Choose who can view your public profile" rightText={profileVisibilityLabels[privacySettings.profileVisibility]} onPress={() => {
            const order: ProfileVisibility[] = ["friends", "public", "private"];
            const next = order[(order.indexOf(privacySettings.profileVisibility) + 1) % order.length];
            void updatePrivacySettings({ profileVisibility: next });
          }} />
          <View style={styles.settingsPreferenceItem}>
            <View style={styles.settingsPreferenceLeft}><View style={[styles.settingsIconWrap, styles.settingsIconPurple]}><UsersRound color={settingsLightColors.accent} size={20} /></View><View style={styles.settingsPreferenceCopy}><Text style={styles.settingsPreferenceLabel}>Default post audience</Text><Text style={styles.settingsPreferenceSubtitle}>New posts start with this audience</Text></View></View>
            <AudienceChip value={privacySettings.defaultPostAudience} onPress={() => setPrivacyPicker("post")} />
          </View>
          <View style={styles.settingsPreferenceItem}>
            <View style={styles.settingsPreferenceLeft}><View style={[styles.settingsIconWrap, styles.settingsIconGreen]}><Globe2 color={settingsLightColors.success} size={20} /></View><View style={styles.settingsPreferenceCopy}><Text style={styles.settingsPreferenceLabel}>Default story audience</Text><Text style={styles.settingsPreferenceSubtitle}>Stories expire after 24 hours</Text></View></View>
            <AudienceChip value={privacySettings.defaultStoryAudience} onPress={() => setPrivacyPicker("story")} />
          </View>
          <View style={styles.settingsNoticeCard}><LockKeyhole color={settingsLightColors.accent} size={17} /><Text style={styles.settingsStatusText}>Health metrics, body report and blood pressure stay private by default.</Text></View>
        </SettingsSection>

        <SettingsSection title={t("settings.sections.notifications")}>
          <SettingsToggleItem tone="purple" icon={Dumbbell} label={t("settings.workoutReminders")} subtitle={t("settings.workoutRemindersSubtitle", { time: formatReminderTimeLabel(preferences.workoutReminderTime) })} value={preferences.workoutReminders} onValueChange={(value) => setPreference("workoutReminders", value)} />
          <SettingsTimePickerItem
            tone="gray"
            icon={Clock3}
            label={t("settings.workoutReminderTime")}
            value={preferences.workoutReminderTime}
            onSelect={(time) => setPreference("workoutReminderTime", time)}
          />
          <SettingsToggleItem tone="green" icon={Salad} label={t("settings.mealReminders")} subtitle={t("settings.mealRemindersSubtitle", { time: formatReminderTimeLabel(preferences.mealReminderTime) })} value={preferences.mealReminders} onValueChange={(value) => setPreference("mealReminders", value)} />
          <SettingsTimePickerItem
            tone="gray"
            icon={Clock3}
            label={t("settings.mealReminderTime")}
            value={preferences.mealReminderTime}
            onSelect={(time) => setPreference("mealReminderTime", time)}
          />
          <SettingsMenuItem tone="blue" icon={Bell} label={reminderStatus?.supported ? t("settings.syncLocalReminders") : t("settings.browserPreviewMode")} subtitle={reminderStatus?.message ?? t("settings.checkingReminderSupport")} disabled={!reminderStatus?.supported || syncingReminders || (!preferences.dailyStepReminders && !preferences.workoutReminders && !preferences.mealReminders)} onPress={handleSyncReminders} rightText={syncingReminders ? t("common.syncing") : undefined} />
          <SettingsMenuItem tone="red" icon={ShieldAlert} label={t("settings.cancelScheduledReminders")} disabled={!reminderStatus?.supported || syncingReminders} onPress={handleCancelReminders} />
        </SettingsSection>

        <SettingsSection title={t("voice.section", { defaultValue: "Voice" })}>
          <SettingsMenuItem
            tone="purple"
            icon={Volume2}
            label={t("voice.settings", { defaultValue: "Voice settings" })}
            subtitle={t("voice.settingsSubtitle", {
              defaultValue: "Voice input, AI read-aloud, voice type, speed, and auto-play."
            })}
            onPress={() => setVoiceSettingsVisible(true)}
            rightText={voiceSettings.enabled ? t("common.on", { defaultValue: "On" }) : t("common.off", { defaultValue: "Off" })}
          />
        </SettingsSection>

        <SettingsSection title={t("settings.sections.healthData")}>
          <SettingsToggleItem tone="green" icon={HeartPulse} label={t("settings.healthConnect")} subtitle={healthSyncStatus?.message ?? t("settings.healthConnectSubtitle")} value={preferences.healthKitEnabled || preferences.healthConnectEnabled} onValueChange={(value) => setPreference(Platform.OS === "ios" ? "healthKitEnabled" : "healthConnectEnabled", value)} />
          <SettingsMenuItem tone="blue" icon={HeartPulse} label={t("settings.stepTracking")} subtitle={`${healthSyncStatus?.source ?? "Manual"} ${t("settings.healthSync")}`} onPress={handleSyncPreviewHealth} rightText={syncingHealth ? t("common.syncing") : t("common.sync")} />
          <SettingsMenuItem tone="purple" icon={FileText} label={t("settings.manualEntry")} subtitle={t("settings.manualEntrySubtitle")} onPress={handleResetHealthPreview} rightText={t("common.reset")} />
        </SettingsSection>

        <SettingsSection title={t("settings.sections.account")}>
          <SettingsMenuItem tone="blue" icon={CircleUserRound} label={t("settings.profile")} subtitle={t("settings.profileSubtitle", { defaultValue: "Name, photo, and fitness details" })} onPress={() => navigation.navigate("Main", { screen: "Profile" })} />
          <SettingsMenuItem tone="orange" icon={LockKeyhole} label={t("settings.changePassword")} subtitle={t("settings.changePasswordSubtitle", { defaultValue: "Update your password" })} onPress={() => setSettingsStatus(t("settings.passwordResetNotice"))} />
          <SettingsMenuItem tone="purple" icon={Mail} label={t("settings.emailPreferences")} subtitle={t("settings.emailPreferencesSubtitle", { defaultValue: "Newsletters and updates" })} onPress={() => setSettingsStatus(t("settings.emailPreferenceNotice"))} />
          <SettingsMenuItem tone="red" icon={Trash2} label={t("settings.deleteAccount")} subtitle={t("settings.deleteAccountSubtitle", { defaultValue: "Permanently delete your data" })} danger onPress={() => setDeleteModalVisible(true)} />
        </SettingsSection>

        <SettingsSection title={t("settings.sections.support")}>
          <SettingsMenuItem tone="gray" icon={HelpCircle} label={t("settings.helpCenter")} subtitle={t("settings.helpCenterSubtitle", { defaultValue: "FAQs and guides" })} onPress={() => void Linking.openURL("https://peefit.com/support")} />
          <SettingsMenuItem tone="blue" icon={Mail} label={t("settings.contactUs")} subtitle={t("settings.contactUsSubtitle", { defaultValue: "Get help from our team" })} onPress={() => Linking.openURL("mailto:Support@peefit.com")} />
          <SettingsMenuItem tone="purple" icon={ShieldAlert} label={t("settings.privacyPolicy")} subtitle={t("settings.privacyPolicySubtitle", { defaultValue: "How we handle your data" })} onPress={() => void Linking.openURL("https://peefit.com/privacy-policy")} />
          <SettingsMenuItem tone="gray" icon={FileText} label={t("settings.termsOfService")} subtitle={t("settings.termsOfServiceSubtitle", { defaultValue: "Terms and conditions" })} onPress={() => void Linking.openURL("https://peefit.com/terms")} />
        </SettingsSection>

        <Pressable accessibilityRole="button" onPress={() => setSignOutModalVisible(true)} style={({ pressed }) => [styles.settingsSignOutButton, pressed && styles.settingsPressed]}>
          <LogOut color={settingsLightColors.danger} size={20} />
          <Text style={styles.settingsSignOutText}>{t("settings.signOut")}</Text>
        </Pressable>

        <View style={styles.settingsVersionContainer}>
          <Text style={styles.settingsVersionText}>{t("settings.version")}</Text>
          <Text style={styles.settingsVersionSubtext}>{t("settings.poweredBy")}</Text>
        </View>

        <Pressable accessibilityRole="button" onPress={handleResetPreferences} style={({ pressed }) => [styles.settingsResetButton, pressed && styles.settingsPressed]}>
          <Text style={styles.settingsResetText}>{t("settings.resetPreferences")}</Text>
        </Pressable>

        <View style={styles.settingsBottomSpacer} />
      </ScrollView>

      <SettingsConfirmModal
        visible={signOutModalVisible}
        title={t("settings.signOut")}
        message={t("settings.signOutMessage")}
        confirmLabel={accountLoading ? t("settings.signingOut") : t("settings.signOut")}
        loading={accountLoading}
        onCancel={() => setSignOutModalVisible(false)}
        onConfirm={handleSignOut}
      />

      <SettingsConfirmModal
        visible={deleteModalVisible}
        title={t("settings.deleteAccount")}
        message={t("settings.deleteAccountMessage")}
        confirmLabel={accountLoading ? t("settings.deleting") : t("common.delete")}
        loading={accountLoading}
        onCancel={() => setDeleteModalVisible(false)}
        onConfirm={handleDeleteAccount}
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
      <AudiencePickerSheet
        visible={privacyPicker !== null}
        value={privacyPicker === "story" ? privacySettings.defaultStoryAudience : privacySettings.defaultPostAudience}
        defaultValue={privacyPicker === "story" ? privacySettings.defaultStoryAudience : privacySettings.defaultPostAudience}
        onClose={() => setPrivacyPicker(null)}
        onChange={(value: AudienceSelection) => {
          void updatePrivacySettings(privacyPicker === "story" ? { defaultStoryAudience: value } : { defaultPostAudience: value });
          setPrivacyPicker(null);
        }}
      />
    </AppScreen>
  );
}

export const SettingsLanguageScreen = SettingsScreen;

function formatReminderTimeLabel(value: string) {
  const [hourPart = "0", minutePart = "0"] = value.split(":");
  const hour = Number.parseInt(hourPart, 10);
  const minute = Number.parseInt(minutePart, 10);

  if (!Number.isFinite(hour) || !Number.isFinite(minute)) {
    return value;
  }

  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minute.toString().padStart(2, "0")} ${period}`;
}

function parseReminderTimeParts(value: string) {
  const [hourPart = "7", minutePart = "30"] = value.split(":");
  const hour = Number.parseInt(hourPart, 10);
  const minute = Number.parseInt(minutePart, 10);
  const safeHour = Number.isFinite(hour) ? Math.min(Math.max(hour, 0), 23) : 7;
  const safeMinute = Number.isFinite(minute) ? Math.min(Math.max(minute, 0), 59) : 30;
  const roundedMinute = reminderMinuteOptions.reduce((closest, option) => {
    const optionValue = Number.parseInt(option, 10);
    const closestValue = Number.parseInt(closest, 10);
    return Math.abs(optionValue - safeMinute) < Math.abs(closestValue - safeMinute) ? option : closest;
  }, reminderMinuteOptions[0]);

  return {
    hour: (safeHour % 12 || 12).toString(),
    minute: roundedMinute,
    period: safeHour >= 12 ? "PM" as const : "AM" as const
  };
}

function toReminderTimeValue(hourValue: string, minuteValue: string, period: "AM" | "PM") {
  const parsedHour = Number.parseInt(hourValue, 10);
  const safeHour = Number.isFinite(parsedHour) ? Math.min(Math.max(parsedHour, 1), 12) : 7;
  const hour24 = period === "PM" ? (safeHour === 12 ? 12 : safeHour + 12) : safeHour === 12 ? 0 : safeHour;
  return `${hour24.toString().padStart(2, "0")}:${minuteValue.padStart(2, "0")}`;
}

function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.settingsSection}>
      <Text style={styles.settingsSectionTitle}>{title}</Text>
      <View style={styles.settingsSectionCard}>{children}</View>
    </View>
  );
}

function SettingsToggleItem({
  tone = "blue",
  icon: Icon,
  label,
  subtitle,
  value,
  onValueChange
}: {
  tone?: SettingsTone;
  icon: LucideIcon;
  label: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.settingsPreferenceItem}>
      <View style={styles.settingsPreferenceLeft}>
        <View style={[styles.settingsIconWrap, getSettingsToneStyle(tone)]}>
          <Icon color={getSettingsToneColor(tone)} size={20} />
        </View>
        <View style={styles.settingsPreferenceCopy}>
          <Text style={styles.settingsPreferenceLabel}>{label}</Text>
          {subtitle ? <Text style={styles.settingsPreferenceSubtitle}>{subtitle}</Text> : null}
        </View>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: "#CBD5E1", true: settingsLightColors.accent }}
        thumbColor="#ffffff"
      />
    </View>
  );
}

function SettingsLanguagePicker({
  tone = "purple",
  label,
  value,
  onSelect
}: {
  tone?: SettingsTone;
  label: string;
  value: AppLanguage;
  onSelect: (value: AppLanguage) => void;
}) {
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();

  return (
    <View>
      <Pressable accessibilityRole="button" onPress={() => setOpen((current) => !current)} style={({ pressed }) => [styles.settingsPreferenceItem, pressed && styles.settingsPressed]}>
        <View style={styles.settingsPreferenceLeft}>
          <View style={[styles.settingsIconWrap, getSettingsToneStyle(tone)]}>
            <Globe2 color={getSettingsToneColor(tone)} size={20} />
          </View>
          <View style={styles.settingsPreferenceCopy}>
            <Text style={styles.settingsPreferenceLabel}>{label}</Text>
            <Text style={styles.settingsPreferenceSubtitle}>{t("settings.languageSubtitle", { defaultValue: "Choose your preferred language" })}</Text>
          </View>
        </View>
        <View style={styles.settingsPreferenceRight}>
          <Text style={styles.settingsPreferenceValue}>{value}</Text>
          <ChevronRight color={settingsLightColors.textSecondary} size={18} />
        </View>
      </Pressable>
      {open ? (
        <View style={styles.settingsOptionList}>
          {i18nLanguageOptions.map((language) => {
            const selected = language.label === value;

            return (
              <Pressable
                key={language.code}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => {
                  onSelect(language.label);
                  setOpen(false);
                }}
                style={({ pressed }) => [styles.settingsLanguageOption, selected && styles.settingsLanguageOptionActive, pressed && styles.settingsPressed]}
              >
                <View style={[styles.settingsRadio, selected && styles.settingsRadioSelected]}>
                  {selected ? <View style={styles.settingsRadioDot} /> : null}
                </View>
                <View style={styles.settingsLanguageCopy}>
                  <Text style={[styles.settingsOptionText, selected && styles.settingsOptionTextActive]}>{language.label}</Text>
                  <Text style={styles.settingsPreferenceSubtitle}>{language.nativeName}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

function SettingsTimePickerItem({
  tone = "gray",
  icon: Icon,
  label,
  value,
  onSelect
}: {
  tone?: SettingsTone;
  icon: LucideIcon;
  label: string;
  value: string;
  onSelect: (value: string) => void;
}) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const parsedValue = parseReminderTimeParts(value);
  const [draftHour, setDraftHour] = useState(parsedValue.hour);
  const [draftMinute, setDraftMinute] = useState(parsedValue.minute);
  const [draftPeriod, setDraftPeriod] = useState<(typeof reminderPeriodOptions)[number]>(parsedValue.period);

  useEffect(() => {
    if (!visible) {
      return;
    }

    const nextValue = parseReminderTimeParts(value);
    setDraftHour(nextValue.hour);
    setDraftMinute(nextValue.minute);
    setDraftPeriod(nextValue.period);
  }, [value, visible]);

  function handleSave() {
    onSelect(toReminderTimeValue(draftHour, draftMinute, draftPeriod));
    setVisible(false);
  }

  return (
    <View>
      <Pressable accessibilityRole="button" onPress={() => setVisible(true)} style={({ pressed }) => [styles.settingsPreferenceItem, pressed && styles.settingsPressed]}>
        <View style={styles.settingsPreferenceLeft}>
          <View style={[styles.settingsIconWrap, getSettingsToneStyle(tone)]}>
            <Icon color={getSettingsToneColor(tone)} size={20} />
          </View>
          <View style={styles.settingsPreferenceCopy}>
            <Text style={styles.settingsPreferenceLabel}>{label}</Text>
            <Text style={styles.settingsPreferenceSubtitle}>{t("settings.tapToChooseTime", { defaultValue: "Tap to choose a reminder time" })}</Text>
          </View>
        </View>
        <View style={styles.settingsPreferenceRight}>
          <Text style={styles.settingsPreferenceValue}>{formatReminderTimeLabel(value)}</Text>
          <ChevronRight color={settingsLightColors.textSecondary} size={18} />
        </View>
      </Pressable>

      <Modal transparent animationType="slide" visible={visible} onRequestClose={() => setVisible(false)}>
        <View style={styles.settingsTimeModalOverlay}>
          <View style={styles.settingsTimeModalCard}>
            <View style={styles.settingsTimeModalHandle} />
            <View style={styles.settingsTimeModalHeader}>
              <View>
                <Text style={styles.settingsTimeModalTitle}>{label}</Text>
                <Text style={styles.settingsTimeModalSubtitle}>{formatReminderTimeLabel(toReminderTimeValue(draftHour, draftMinute, draftPeriod))}</Text>
              </View>
              <DrawerCloseButton onPress={() => setVisible(false)} style={({ pressed }) => [styles.settingsTimeCloseButton, pressed && styles.settingsPressed]} />
            </View>

            <View style={styles.settingsTimePickerGrid}>
              <SettingsTimePickerColumn
                label={t("settings.hour", { defaultValue: "Hour" })}
                options={reminderHourOptions}
                selected={draftHour}
                onSelect={setDraftHour}
              />
              <SettingsTimePickerColumn
                label={t("settings.minute", { defaultValue: "Minute" })}
                options={reminderMinuteOptions}
                selected={draftMinute}
                onSelect={setDraftMinute}
              />
              <SettingsTimePickerColumn
                label={t("settings.period", { defaultValue: "Period" })}
                options={[...reminderPeriodOptions]}
                selected={draftPeriod}
                onSelect={(period) => setDraftPeriod(period as (typeof reminderPeriodOptions)[number])}
              />
            </View>

            <View style={styles.settingsTimeModalActions}>
              <Pressable accessibilityRole="button" onPress={() => setVisible(false)} style={({ pressed }) => [styles.settingsTimeSecondaryButton, pressed && styles.settingsPressed]}>
                <Text style={styles.settingsTimeSecondaryText}>{t("common.cancel", { defaultValue: "Cancel" })}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={handleSave} style={({ pressed }) => [styles.settingsTimePrimaryButton, pressed && styles.settingsPressed]}>
                <Text style={styles.settingsTimePrimaryText}>{t("common.save", { defaultValue: "Save" })}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function SettingsTimePickerColumn({
  label,
  options,
  selected,
  onSelect
}: {
  label: string;
  options: string[];
  selected: string;
  onSelect: (value: string) => void;
}) {
  return (
    <View style={styles.settingsTimeColumn}>
      <Text style={styles.settingsTimeColumnLabel}>{label}</Text>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.settingsTimeColumnContent}>
        {options.map((option) => {
          const active = option === selected;

          return (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => onSelect(option)}
              style={({ pressed }) => [styles.settingsTimeOption, active && styles.settingsTimeOptionActive, pressed && styles.settingsPressed]}
            >
              <Text style={[styles.settingsTimeOptionText, active && styles.settingsTimeOptionTextActive]}>{option}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function SettingsMenuItem({
  tone = "blue",
  icon: Icon,
  label,
  subtitle,
  rightText,
  danger,
  disabled,
  onPress
}: {
  tone?: SettingsTone;
  icon: LucideIcon;
  label: string;
  subtitle?: string;
  rightText?: string;
  danger?: boolean;
  disabled?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.settingsMenuItem, danger && styles.settingsMenuItemDanger, disabled && styles.settingsDisabled, pressed && styles.settingsPressed]}
    >
      <View style={styles.settingsMenuLeft}>
        <View style={[styles.settingsIconWrap, getSettingsToneStyle(danger ? "red" : tone)]}>
          <Icon color={danger ? settingsLightColors.danger : getSettingsToneColor(tone)} size={20} />
        </View>
        <View style={styles.settingsPreferenceCopy}>
          <Text style={[styles.settingsMenuLabel, danger && styles.settingsMenuLabelDanger]}>{label}</Text>
          {subtitle ? <Text style={styles.settingsPreferenceSubtitle}>{subtitle}</Text> : null}
        </View>
      </View>
      {rightText ? <Text style={styles.settingsMenuRightText}>{rightText}</Text> : <ChevronRight color={danger ? settingsLightColors.danger : settingsLightColors.textSecondary} size={18} />}
    </Pressable>
  );
}

function getSettingsToneStyle(tone: SettingsTone) {
  switch (tone) {
    case "green":
      return styles.settingsIconGreen;
    case "purple":
      return styles.settingsIconPurple;
    case "orange":
      return styles.settingsIconOrange;
    case "red":
      return styles.settingsIconRed;
    case "gray":
      return styles.settingsIconGray;
    case "blue":
    default:
      return styles.settingsIconBlue;
  }
}

function getSettingsToneColor(tone: SettingsTone) {
  switch (tone) {
    case "green":
      return settingsLightColors.success;
    case "purple":
      return settingsLightColors.purple;
    case "orange":
      return settingsLightColors.warning;
    case "red":
      return settingsLightColors.danger;
    case "gray":
      return settingsLightColors.textSecondary;
    case "blue":
    default:
      return settingsLightColors.accent;
  }
}

function SettingsConfirmModal({
  visible,
  title,
  message,
  confirmLabel,
  loading,
  onCancel,
  onConfirm
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  loading: boolean;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}) {
  const { t } = useTranslation();

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onCancel}>
      <View style={styles.settingsModalOverlay}>
        <View style={styles.settingsModalCard}>
          <Text style={styles.settingsModalTitle}>{title}</Text>
          <Text style={styles.settingsModalText}>{message}</Text>
          <View style={styles.settingsModalActions}>
            <SecondaryButton disabled={loading} onPress={onCancel} style={styles.settingsModalButton}>
              {t("common.cancel", { defaultValue: "Cancel" })}
            </SecondaryButton>
            <PrimaryButton disabled={loading} onPress={onConfirm} style={[styles.settingsModalButton, styles.settingsModalDangerButton]}>
              {confirmLabel}
            </PrimaryButton>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function FoodScannerScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [isScanning, setIsScanning] = useState(true);
  const [scanResult, setScanResult] = useState<BarcodeScanningResult | undefined>();
  const [product, setProduct] = useState<ScannedFoodProduct | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [savingFood, setSavingFood] = useState(false);
  const [scannerError, setScannerError] = useState<string | undefined>();
  const [selectedMeal, setSelectedMeal] = useState<MealType>("Snack");

  function handleBarcodeScanned(result: BarcodeScanningResult) {
    if (!isScanning) {
      return;
    }

    setScanResult(result);
    setIsScanning(false);
    setScannerError(undefined);
    setProduct(null);
    void handleLookup(result.data);
  }

  async function handleLookup(barcode: string) {
    setLookupLoading(true);

    try {
      const result = await handleScanResult(barcode);
      setProduct(result.product);

      if (!result.product) {
        setScannerError(result.message);
      }
    } catch (lookupError) {
      setScannerError(getErrorMessage(lookupError, t("foodScanner.lookupFailed", { defaultValue: "Food lookup failed." })));
    } finally {
      setLookupLoading(false);
    }
  }

  async function handleSaveScannedFood() {
    if (!user || !product) {
      return;
    }

    setSavingFood(true);
    setScannerError(undefined);

    try {
      await createFoodLog({
        userId: user.id,
        mealType: selectedMeal,
        foodName: product.name,
        servingLabel: product.servingLabel,
        calories: product.calories,
        proteinG: product.proteinG,
        carbsG: product.carbsG,
        fatG: product.fatG
      });
      setScannerError(t("foodScanner.saved", { defaultValue: "Saved to today's Fuel log." }));
    } catch (saveError) {
      setScannerError(getErrorMessage(saveError, t("foodScanner.saveFailed", { defaultValue: "Could not save scanned food." })));
    } finally {
      setSavingFood(false);
    }
  }

  function resetScanner() {
    setScanResult(undefined);
    setProduct(null);
    setScannerError(undefined);
    setIsScanning(true);
  }

  const hasPermission = permission?.granted;

  return (
    <AppScreen contentStyle={styles.scannerScreen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label={t("common.back")} color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>{t("fuel.foodScanner")}</Text>
      </View>

      <Card style={styles.chatHeroCard}>
        <View style={styles.heroTop}>
          <View style={[styles.heroIcon, { backgroundColor: theme.colors.tertiary }]}>
            <ScanBarcode color={theme.colors.onPrimary} size={28} />
          </View>
          <View style={styles.chatHeroCopy}>
            <Text style={[styles.eyebrow, { color: theme.colors.tertiary }]}>{t("foodScanner.barcodeScanner", { defaultValue: "Barcode Scanner" })}</Text>
            <Text style={styles.chatTitle}>{t("foodScanner.title", { defaultValue: "Scan packaged foods." })}</Text>
            <Text style={styles.chatSubtitle}>{t("foodScanner.subtitle")}</Text>
          </View>
        </View>
      </Card>

      <View style={styles.scannerFrame}>
        {hasPermission ? (
          <CameraView
            active={isScanning}
            barcodeScannerSettings={{
              barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "code128", "qr"]
            }}
            facing="back"
            onBarcodeScanned={isScanning ? handleBarcodeScanned : undefined}
            style={styles.cameraPreview}
          />
        ) : (
          <View style={styles.permissionPanel}>
            <Camera color={theme.colors.tertiary} size={34} />
            <Text style={styles.statusTitle}>{t("foodScanner.cameraNeeded", { defaultValue: "Camera access needed" })}</Text>
            <Text style={styles.statusText}>
              {t("foodScanner.cameraDescription", { defaultValue: "Allow camera access to scan food barcodes." })} {Platform.OS === "web" ? t("foodScanner.webCameraNote", { defaultValue: "Use HTTPS or localhost for browser camera access." }) : ""}
            </Text>
            <PrimaryButton onPress={requestPermission}>{t("foodScanner.allowCamera", { defaultValue: "Allow Camera" })}</PrimaryButton>
          </View>
        )}

        {hasPermission ? (
          <View pointerEvents="none" style={styles.scanGuide}>
            <View style={styles.scanGuideBox} />
            <Text style={styles.scanGuideText}>{t("foodScanner.alignBarcode", { defaultValue: "Align barcode inside the frame" })}</Text>
          </View>
        ) : null}
      </View>

      <Card style={styles.scanResultCard}>
        <SectionHeader title={t("foodScanner.scanResult", { defaultValue: "Scan Result" })} actionLabel={lookupLoading ? t("foodScanner.lookingUp", { defaultValue: "Looking up" }) : scanResult ? t("foodScanner.captured", { defaultValue: "Captured" }) : t("foodScanner.waiting", { defaultValue: "Waiting" })} />
        {scanResult ? (
          <View style={styles.scanResultBody}>
            <ListRow
              icon={ScanBarcode}
              title={scanResult.data}
              subtitle={t("foodScanner.barcodeType", { type: scanResult.type, defaultValue: "Barcode type: {{type}}" })}
              value={t("foodScanner.ready", { defaultValue: "Ready" })}
              color={theme.colors.tertiary}
            />
            {lookupLoading ? (
              <View style={styles.lookupLoading}>
                <ActivityIndicator color={theme.colors.tertiary} />
                <Text style={styles.chatMetaText}>{t("foodScanner.checkingOff")}</Text>
              </View>
            ) : null}
            {product ? (
              <View style={styles.productPanel}>
                <Text style={styles.productName}>{product.name}</Text>
                <Text style={styles.productMeta}>
                  {[product.brand, product.servingLabel, t("fuel.openFoodFacts")].filter(Boolean).join(" · ")}
                </Text>
                <View style={styles.productMacroGrid}>
                  <NutritionPill label={t("fuel.calories")} value={`${Math.round(product.calories)}`} />
                  <NutritionPill label={t("fuel.protein")} value={`${product.proteinG}g`} />
                  <NutritionPill label={t("fuel.carbs")} value={`${product.carbsG}g`} />
                  <NutritionPill label={t("fuel.fat")} value={`${product.fatG}g`} />
                </View>
                <View style={styles.mealPickerCompact}>
                  {(["Breakfast", "Lunch", "Dinner", "Snack"] as MealType[]).map((mealType) => (
                    <Pressable
                      accessibilityRole="button"
                      key={mealType}
                      onPress={() => setSelectedMeal(mealType)}
                      style={({ pressed }) => [
                        styles.mealChipSmall,
                        selectedMeal === mealType && styles.mealChipSmallActive,
                        pressed && styles.sendButtonMuted
                      ]}
                    >
                      <Text style={[styles.mealChipSmallText, selectedMeal === mealType && styles.mealChipSmallTextActive]}>{t(`fuel.${mealType.toLowerCase()}`, { defaultValue: mealType })}</Text>
                    </Pressable>
                  ))}
                </View>
                <PrimaryButton disabled={!user || savingFood} onPress={handleSaveScannedFood}>
                  {savingFood ? t("common.saving") : user ? t("foodScanner.saveToFuel", { defaultValue: "Save to Fuel" }) : t("foodScanner.signInToSave", { defaultValue: "Sign in to Save" })}
                </PrimaryButton>
              </View>
            ) : null}
            {scannerError ? <Text style={styles.scannerStatusText}>{scannerError}</Text> : null}
            <SecondaryButton onPress={resetScanner}>{t("foodScanner.scanAgain", { defaultValue: "Scan Again" })}</SecondaryButton>
          </View>
        ) : (
          <Text style={styles.statusText}>{t("foodScanner.noBarcode", { defaultValue: "No barcode captured yet." })}</Text>
        )}
      </Card>
    </AppScreen>
  );
}

export function NutritionAnalysisScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, isConfigured } = useAuth();
  const [logs, setLogs] = useState<FoodLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | undefined>();

  const loadLogs = useCallback(async () => {
    if (!user || !isConfigured) {
      setLogs([]);
      return;
    }

    setLoading(true);
    setAnalysisError(undefined);

    try {
      setLogs(await loadTodayFoodLogs(user.id));
    } catch (loadError) {
      setAnalysisError(getErrorMessage(loadError, t("nutritionAnalysis.loadFailed", { defaultValue: "Could not load nutrition data." })));
    } finally {
      setLoading(false);
    }
  }, [isConfigured, user]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const analysis = useMemo(() => analyzeFoodLogs(logs), [logs]);

  return (
    <AppScreen contentStyle={styles.analysisScreen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label={t("common.back")} color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>{t("fuel.nutritionAnalysis")}</Text>
      </View>

      <Card style={styles.chatHeroCard}>
        <View style={styles.heroTop}>
          <View style={[styles.heroIcon, { backgroundColor: theme.colors.secondary }]}>
            <PieChart color={theme.colors.onPrimary} size={28} />
          </View>
          <View style={styles.chatHeroCopy}>
            <Text style={[styles.eyebrow, { color: theme.colors.secondary }]}>{t("nutritionAnalysis.dailyNutrition", { defaultValue: "Daily Nutrition" })}</Text>
            <Text style={styles.chatTitle}>{t("nutritionAnalysis.title", { defaultValue: "Your food log, translated." })}</Text>
            <Text style={styles.chatSubtitle}>{t("nutritionAnalysis.subtitle", { defaultValue: "Free analysis from meals and scanned foods saved in Fuel." })}</Text>
          </View>
        </View>
      </Card>

      {!user ? (
        <Card style={styles.statusCard}>
          <ShieldAlert color={theme.colors.secondary} size={22} />
          <View style={styles.statusCopy}>
            <Text style={styles.statusTitle}>{t("auth.signInRequired", { defaultValue: "Sign in required" })}</Text>
            <Text style={styles.statusText}>{t("nutritionAnalysis.signInRequired", { defaultValue: "Sign in to analyze saved food logs from Fuel." })}</Text>
          </View>
        </Card>
      ) : null}

      {analysisError ? <Text style={styles.chatErrorText}>{analysisError}</Text> : null}

      <View style={styles.statGrid}>
        <MetricCard icon={Flame} label={t("fuel.calories")} value={`${analysis.calories}`} unit={`/${dailyNutritionTargets.calories}`} color="#f97316" style={styles.statMetricCard} />
        <MetricCard icon={Sparkles} label={t("nutritionAnalysis.meals", { defaultValue: "Meals" })} value={`${analysis.loggedMeals}`} unit={t("nutritionAnalysis.logged", { defaultValue: "logged" })} color={theme.colors.secondary} style={styles.statMetricCard} />
      </View>

      <Card style={styles.analysisCard}>
        <SectionHeader title={t("nutritionAnalysis.macroBalance", { defaultValue: "Macro Balance" })} actionLabel={loading ? t("common.loading") : t("fuel.today")} />
        <View style={styles.analysisMacroGrid}>
          <MacroBar label={t("fuel.protein")} current={analysis.proteinG} goal={dailyNutritionTargets.proteinG} unit="g" />
          <MacroBar label={t("fuel.carbs")} current={analysis.carbsG} goal={dailyNutritionTargets.carbsG} unit="g" color={theme.colors.secondary} />
          <MacroBar label={t("fuel.fat")} current={analysis.fatG} goal={dailyNutritionTargets.fatG} unit="g" color={theme.colors.tertiary} />
        </View>
      </Card>

      <Card style={styles.statusCard}>
        <Sparkles color={theme.colors.secondary} size={22} />
        <View style={styles.statusCopy}>
          <Text style={styles.statusTitle}>{t("nutritionAnalysis.fitaiInsight", { defaultValue: "Peefit Insight" })}</Text>
          <Text style={styles.statusText}>{analysis.insight}</Text>
        </View>
      </Card>

      <View style={styles.section}>
        <SectionHeader title={t("nutritionAnalysis.mealBreakdown", { defaultValue: "Meal Breakdown" })} actionLabel={t("nutritionAnalysis.foodCount", { count: logs.length, defaultValue: "{{count}} foods" })} />
        <Card>
          {analysis.mealBreakdown.map((meal, index) => (
            <View key={meal.mealType}>
              <ListRow
                icon={PieChart}
                title={t(`fuel.${meal.mealType.toLowerCase()}`, { defaultValue: meal.mealType })}
                subtitle={meal.itemCount ? t("nutritionAnalysis.mealSubtitle", { count: meal.itemCount, protein: meal.proteinG, defaultValue: "{{count}} foods - {{protein}}g protein" }) : t("fuel.noMealFoods")}
                value={`${meal.calories} ${t("fuel.kcal")}`}
                color={meal.itemCount ? theme.colors.primary : theme.colors.outline}
              />
              {index < analysis.mealBreakdown.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))}
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title={t("nutritionAnalysis.recentFoodData", { defaultValue: "Recent Food Data" })} actionLabel={loading ? t("common.loading") : t("fuel.today")} />
        <Card>
          {loading ? (
            <View style={styles.lookupLoading}>
              <ActivityIndicator color={theme.colors.primary} />
              <Text style={styles.chatMetaText}>{t("nutritionAnalysis.loadingSavedFoods", { defaultValue: "Loading saved foods..." })}</Text>
            </View>
          ) : logs.length ? (
            logs.slice(0, 5).map((log, index) => (
              <View key={log.id}>
                <ListRow
                  icon={FileText}
                  title={log.foodName}
                  subtitle={`${t(`fuel.${log.mealType.toLowerCase()}`, { defaultValue: log.mealType })} - ${log.servingLabel ?? t("nutritionAnalysis.servingNotSet", { defaultValue: "Serving not set" })}`}
                  value={`${log.calories} ${t("fuel.kcal")}`}
                />
                {index < Math.min(logs.length, 5) - 1 ? <View style={styles.divider} /> : null}
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>{t("nutritionAnalysis.noFoodLogs", { defaultValue: "No food logs yet today. Add food in Fuel or scan a barcode." })}</Text>
          )}
        </Card>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: theme.spacing.lg,
    paddingBottom: theme.spacing.xl
  },
  chatScreen: {
    gap: theme.spacing.md,
    paddingBottom: 112
  },
  scannerScreen: {
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.xl
  },
  analysisScreen: {
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.xl
  },
  communityShell: {
    flex: 1,
    paddingHorizontal: 0,
    backgroundColor: "#0a0a1a"
  },
  communityScreen: {
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.containerPadding,
    paddingTop: theme.spacing.md,
    paddingBottom: 104,
    backgroundColor: "#0a0a1a"
  },
  communityTopBar: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  communityBrandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  communityAppAvatar: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "rgba(206,189,255,0.34)",
    backgroundColor: "rgba(255,255,255,0.08)"
  },
  communityAppAvatarText: {
    color: "#cebdff",
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  communityBrand: {
    color: "#cebdff",
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  communityTopActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  communityGlassIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(255,255,255,0.08)"
  },
  communityHeaderBlock: {
    gap: theme.spacing.xs
  },
  communityTitle: {
    color: "#e7e0ee",
    fontSize: theme.typography.headlineLgMobile.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.headlineLgMobile.lineHeight
  },
  communitySubtitle: {
    color: "rgba(203,195,215,0.7)",
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  communityFilters: {
    gap: 6,
    paddingRight: theme.spacing.containerPadding,
    paddingVertical: 4
  },
  communityFilterPill: {
    minHeight: 34,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(255,255,255,0.08)"
  },
  communityFilterPillActive: {
    borderColor: "rgba(206,189,255,0.54)",
    backgroundColor: "#6c3ce1",
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.36,
    shadowRadius: 14,
    elevation: 6
  },
  communityFilterText: {
    color: "rgba(231,224,238,0.68)",
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14
  },
  communityFilterTextActive: {
    color: "#ffffff"
  },
  communityStatusText: {
    color: "#cebdff",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  communityComposer: {
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.06)"
  },
  communityComposerCategories: {
    gap: theme.spacing.sm
  },
  communityMiniPill: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)"
  },
  communityMiniPillActive: {
    backgroundColor: "rgba(108,60,225,0.72)",
    borderColor: "rgba(206,189,255,0.4)"
  },
  communityMiniPillText: {
    color: "rgba(231,224,238,0.72)",
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight
  },
  communityMiniPillTextActive: {
    color: "#ffffff"
  },
  communityDarkInput: {
    minHeight: 48,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    color: "#e7e0ee",
    backgroundColor: "rgba(255,255,255,0.06)",
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  communityDarkBodyInput: {
    minHeight: 96,
    textAlignVertical: "top"
  },
  communityDarkBodyInputExpanded: {
    minHeight: 180
  },
  communityPostStack: {
    gap: theme.spacing.lg
  },
  communitySectionTitle: {
    color: "#e7e0ee",
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  communitySavedGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: theme.spacing.md
  },
  communitySavedCard: {
    width: "48%",
    overflow: "hidden",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.055)"
  },
  communitySavedCardPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.98 }]
  },
  communitySavedCardImage: {
    width: "100%",
    height: 118
  },
  communitySavedCardPlaceholder: {
    height: 118,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(108,60,225,0.14)"
  },
  communitySavedCardEmoji: {
    fontSize: 30,
    lineHeight: 36
  },
  communitySavedCardInfo: {
    minHeight: 76,
    gap: 4,
    padding: theme.spacing.sm
  },
  communitySavedCardTitle: {
    color: "#e7e0ee",
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17
  },
  communitySavedCardCategory: {
    color: "rgba(255,255,255,0.42)",
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  communitySavedCardActions: {
    position: "absolute",
    top: 8,
    right: 8,
    flexDirection: "row",
    gap: 5
  },
  communitySavedCardAction: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    backgroundColor: "rgba(10,10,26,0.72)"
  },
  communityQuoteHero: {
    minHeight: 280,
    overflow: "hidden",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: "rgba(255,255,255,0.06)",
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.28,
    shadowRadius: 30,
    elevation: 9
  },
  communityQuoteImage: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: "100%",
    height: "100%"
  },
  communityQuoteOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(10,10,26,0.42)"
  },
  communityQuoteHeroContent: {
    flex: 1,
    justifyContent: "flex-end",
    gap: theme.spacing.sm,
    padding: theme.spacing.lg
  },
  communityQuoteBadge: {
    alignSelf: "flex-start",
    overflow: "hidden",
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 5,
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(10,10,26,0.62)",
    color: "#cebdff",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.8,
    textTransform: "uppercase"
  },
  communityQuoteHeroText: {
    color: "#ffffff",
    fontSize: theme.typography.headlineLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.headlineLg.lineHeight,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8
  },
  communityQuoteAuthor: {
    color: "#cebdff",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  communityQuoteCard: {
    minHeight: 230,
    overflow: "hidden",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.055)"
  },
  communityQuoteCardImage: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: "100%",
    height: "100%"
  },
  communityQuoteCardOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(10,10,26,0.5)"
  },
  communityQuoteCardContent: {
    minHeight: 176,
    justifyContent: "flex-end",
    gap: theme.spacing.sm,
    padding: theme.spacing.md
  },
  communityQuoteText: {
    color: "#ffffff",
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6
  },
  communityQuoteActions: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(10,10,26,0.58)"
  },
  communityPostCardDark: {
    overflow: "hidden",
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.055)",
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.16,
    shadowRadius: 28,
    elevation: 6
  },
  communityPostHeaderDark: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  communityAuthorRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  communityAvatarDark: {
    overflow: "hidden",
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "rgba(206,189,255,0.24)",
    backgroundColor: "rgba(255,255,255,0.08)"
  },
  communityAvatarImage: {
    width: "100%",
    height: "100%"
  },
  communityAvatarTextDark: {
    color: "#ffffff",
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 30
  },
  communityAuthorCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  communityAuthorName: {
    color: "#e7e0ee",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  communityPostMeta: {
    color: "rgba(203,195,215,0.55)",
    fontSize: theme.typography.labelSm.fontSize,
    lineHeight: theme.typography.labelSm.lineHeight
  },
  communityCategoryBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 5,
    borderRadius: theme.radii.full,
    borderWidth: 1
  },
  communityCategoryText: {
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  communityPostTitleDark: {
    color: "#e7e0ee",
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  communityQuoteTitle: {
    fontSize: theme.typography.headlineMd.fontSize,
    fontStyle: "italic",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  communityPostBodyDark: {
    marginTop: theme.spacing.xs,
    color: "rgba(231,224,238,0.76)",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "600",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  communityPostImageFrame: {
    overflow: "hidden",
    width: "100%",
    aspectRatio: 1.78,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  communityPostImageFrameTall: {
    aspectRatio: 0.72
  },
  communityPostImage: {
    width: "100%",
    height: "100%"
  },
  communityCommentPreviewDark: {
    gap: 2,
    padding: theme.spacing.sm,
    borderRadius: theme.radii.md,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  communityCommentAuthorDark: {
    color: "#cebdff",
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelSm.lineHeight
  },
  communityCommentTextDark: {
    color: "rgba(231,224,238,0.72)",
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  communityReactionRowDark: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.06)"
  },
  communityReactionLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  communityReactionButtonDark: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 2
  },
  communitySaveButtonDark: {
    minWidth: 34,
    minHeight: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,255,255,0.04)"
  },
  communityReactionTextDark: {
    color: "rgba(231,224,238,0.62)",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  communityReactionTextActiveDark: {
    color: "#cebdff"
  },
  communityCommentComposerDark: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingTop: theme.spacing.xs
  },
  communityCommentInputDark: {
    flex: 1,
    minHeight: 42,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    color: "#e7e0ee",
    backgroundColor: "rgba(255,255,255,0.06)",
    fontSize: theme.typography.labelMd.fontSize
  },
  communityCommentSendDark: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: "#6c3ce1"
  },
  communityEmptyCard: {
    padding: theme.spacing.lg,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.055)"
  },
  communityEmptyText: {
    color: "rgba(231,224,238,0.74)",
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  communitySafetyCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  communitySafetyText: {
    flex: 1,
    color: "rgba(231,224,238,0.68)",
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  communityBottomSpace: {
    height: theme.spacing.xl
  },
  communityFab: {
    position: "absolute",
    right: theme.spacing.xl,
    bottom: 28,
    zIndex: 4,
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    backgroundColor: "#6c3ce1",
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.48,
    shadowRadius: 24,
    elevation: 10
  },
  communityFabPressed: {
    transform: [{ scale: 0.94 }]
  },
  communityModalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.58)"
  },
  communityModalCard: {
    gap: theme.spacing.md,
    minHeight: 320,
    padding: theme.spacing.lg,
    paddingBottom: 40,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "#1a1a2e"
  },
  communityModalCardExpanded: {
    height: "86%"
  },
  communityDetailModalCard: {
    height: "78%"
  },
  communityDetailModalScroll: {
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.xl
  },
  communityModalHandle: {
    width: 48,
    height: 4,
    alignSelf: "center",
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.22)"
  },
  communityModalTitle: {
    flex: 1,
    color: "#e7e0ee",
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  communityModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  communityModalHeaderActions: {
    flexDirection: "row",
    gap: theme.spacing.xs
  },
  communityModalIconButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.06)"
  },
  communityModalActions: {
    flexDirection: "row",
    gap: theme.spacing.sm
  },
  communityImageComposer: {
    gap: theme.spacing.sm
  },
  communityImagePreviewRow: {
    gap: theme.spacing.sm,
    paddingVertical: 2
  },
  communityComposerImagePreview: {
    width: 86,
    height: 86,
    overflow: "hidden",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: "rgba(255,255,255,0.06)"
  },
  communityComposerImagePreviewImage: {
    width: "100%",
    height: "100%"
  },
  communityComposerImageRemove: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "rgba(10,10,26,0.82)"
  },
  communityComposerImageRemoveText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  communityModalButton: {
    flex: 1
  },
  communityDock: {
    position: "absolute",
    left: theme.spacing.md,
    right: theme.spacing.md,
    bottom: theme.spacing.md,
    zIndex: 3,
    minHeight: 74,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: theme.spacing.sm,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(15,13,22,0.92)",
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 10
  },
  communityDockItem: {
    position: "relative",
    minWidth: 52,
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    gap: 2
  },
  communityDockLabel: {
    color: "rgba(231,224,238,0.56)",
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 14
  },
  communityDockLabelActive: {
    color: "#cebdff"
  },
  communityDockIndicator: {
    position: "absolute",
    top: -7,
    width: 30,
    height: 3,
    borderRadius: theme.radii.full,
    backgroundColor: "#cebdff"
  },
  header: {
    position: "relative",
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  headerTitle: {
    color: theme.colors.primary,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  chatMenuButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: "auto",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(255,255,255,0.06)"
  },
  chatMenuDropdown: {
    position: "absolute",
    top: 54,
    right: 0,
    zIndex: 100,
    minWidth: 174,
    overflow: "hidden",
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(33,30,40,0.97)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.32,
    shadowRadius: 18,
    elevation: 12
  },
  chatMenuItem: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16
  },
  chatMenuItemText: {
    color: "#e7e0ee",
    fontSize: 14,
    fontWeight: "700"
  },
  chatMenuItemDangerText: {
    color: "#ffb3b0"
  },
  chatMenuDivider: {
    height: 1,
    marginVertical: 4,
    backgroundColor: "rgba(255,255,255,0.07)"
  },
  chatPressed: {
    opacity: 0.78
  },
  heroCard: {
    gap: theme.spacing.lg,
    borderRadius: theme.radii.xl,
    backgroundColor: "rgba(108,60,225,0.10)"
  },
  chatHeroCard: {
    gap: theme.spacing.md,
    borderRadius: theme.radii.xl,
    backgroundColor: "rgba(108,60,225,0.10)"
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  heroIcon: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.xl
  },
  chatHeroCopy: {
    flex: 1,
    minWidth: 0
  },
  eyebrow: {
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  title: {
    marginTop: theme.spacing.xs,
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineLgMobile.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineLgMobile.lineHeight
  },
  chatTitle: {
    marginTop: theme.spacing.xs,
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  subtitle: {
    marginTop: theme.spacing.sm,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  chatSubtitle: {
    marginTop: theme.spacing.xs,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  statGrid: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  statCard: {
    flex: 1,
    gap: theme.spacing.xs
  },
  statMetricCard: {
    flex: 1
  },
  statLabel: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  statValue: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  statusCard: {
    flexDirection: "row",
    gap: theme.spacing.md,
    backgroundColor: "rgba(255,255,255,0.06)"
  },
  statusCopy: {
    flex: 1
  },
  statusTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  statusText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  chatErrorCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    backgroundColor: "rgba(255,180,171,0.12)"
  },
  chatErrorText: {
    flex: 1,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  chatMessages: {
    gap: theme.spacing.sm
  },
  chatLoading: {
    minHeight: 72,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm
  },
  chatMetaText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  emptyChatCard: {
    flexDirection: "row",
    gap: theme.spacing.md,
    backgroundColor: "rgba(255,255,255,0.06)"
  },
  assistantThinking: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.sm
  },
  chatBubbleRow: {
    flexDirection: "row",
    justifyContent: "flex-start"
  },
  chatBubbleRowUser: {
    justifyContent: "flex-end"
  },
  chatBubble: {
    maxWidth: "86%",
    gap: theme.spacing.xs,
    padding: theme.spacing.md,
    borderRadius: theme.radii.lg
  },
  assistantBubble: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)"
  },
  userBubble: {
    backgroundColor: theme.colors.primaryContainer
  },
  chatBubbleLabel: {
    color: theme.colors.secondary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  userBubbleLabel: {
    color: "#ffffff"
  },
  chatBubbleText: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  userBubbleText: {
    color: "#ffffff"
  },
  chatComposer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: theme.spacing.sm,
    padding: theme.spacing.sm
  },
  chatInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
    color: theme.colors.onSurface,
    backgroundColor: "rgba(255,255,255,0.06)",
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  sendButton: {
    minHeight: 44,
    minWidth: 72,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.primaryContainer
  },
  sendButtonMuted: {
    opacity: 0.55
  },
  sendButtonText: {
    color: "#ffffff",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  scannerFrame: {
    minHeight: 360,
    overflow: "hidden",
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.inverseSurface
  },
  cameraPreview: {
    flex: 1,
    minHeight: 360
  },
  permissionPanel: {
    minHeight: 360,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    backgroundColor: "rgba(255,255,255,0.06)"
  },
  scanGuide: {
    position: "absolute",
    inset: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.md
  },
  scanGuideBox: {
    width: "72%",
    height: 128,
    borderWidth: 3,
    borderColor: theme.colors.primaryFixed,
    borderRadius: theme.radii.lg,
    backgroundColor: "transparent"
  },
  scanGuideText: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  scanResultCard: {
    gap: theme.spacing.md
  },
  scanResultBody: {
    gap: theme.spacing.md
  },
  analysisCard: {
    gap: theme.spacing.md
  },
  analysisMacroGrid: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  optionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm
  },
  preferenceChip: {
    minHeight: 42,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  preferenceChipSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: "rgba(206,189,255,0.14)"
  },
  preferenceChipText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  preferenceChipTextSelected: {
    color: theme.colors.primary
  },
  weekGrid: {
    flexDirection: "row",
    gap: theme.spacing.sm
  },
  dayTile: {
    flex: 1,
    minHeight: 160,
    alignItems: "center",
    gap: theme.spacing.xs,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
    backgroundColor: "rgba(255,255,255,0.06)"
  },
  dayLabel: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight
  },
  dayDate: {
    color: theme.colors.onSurfaceVariant,
    fontSize: 10,
    fontWeight: "700"
  },
  dayScoreTrack: {
    flex: 1,
    width: 8,
    minHeight: 56,
    justifyContent: "flex-end",
    overflow: "hidden",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,255,255,0.08)"
  },
  dayScoreFill: {
    width: "100%",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.tertiary
  },
  dayMeta: {
    color: theme.colors.onSurfaceVariant,
    fontSize: 10,
    fontWeight: "800"
  },
  lookupLoading: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  productPanel: {
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radii.lg,
    backgroundColor: "rgba(255,179,176,0.12)"
  },
  productName: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  productMeta: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  productMacroGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm
  },
  nutritionPill: {
    flexGrow: 1,
    flexBasis: "45%",
    gap: theme.spacing.xs,
    padding: theme.spacing.sm,
    borderRadius: theme.radii.md,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  nutritionPillLabel: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  nutritionPillValue: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  mealPickerCompact: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm
  },
  mealChipSmall: {
    minHeight: 34,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  mealChipSmallActive: {
    borderColor: theme.colors.tertiary,
    backgroundColor: "rgba(71,214,255,0.16)"
  },
  mealChipSmallText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight
  },
  mealChipSmallTextActive: {
    color: theme.colors.tertiary
  },
  mapPreviewCard: {
    gap: theme.spacing.md,
    overflow: "hidden"
  },
  mapCanvas: {
    height: 220,
    overflow: "hidden",
    borderRadius: theme.radii.lg,
    backgroundColor: "rgba(255,255,255,0.06)"
  },
  mapRoad: {
    position: "absolute",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,255,255,0.09)"
  },
  mapRoadPrimary: {
    left: "-8%",
    top: "45%",
    width: "116%",
    height: 22,
    transform: [{ rotate: "-12deg" }]
  },
  mapRoadSecondary: {
    left: "48%",
    top: "-12%",
    width: 18,
    height: "130%",
    transform: [{ rotate: "24deg" }]
  },
  mapCenterPulse: {
    position: "absolute",
    left: "45%",
    top: "42%",
    width: 54,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 8,
    borderColor: "rgba(206,189,255,0.34)",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primaryContainer
  },
  mapCenterText: {
    color: "#ffffff",
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800"
  },
  mapPin: {
    position: "absolute",
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "rgba(255,255,255,0.18)",
    borderRadius: theme.radii.full,
    ...theme.shadows.subtle
  },
  mapSelectedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  compactIconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primaryContainer
  },
  searchBox: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.lg,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  searchInput: {
    flex: 1,
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  gymCard: {
    gap: theme.spacing.md
  },
  gymCardSelected: {
    borderWidth: 1.5,
    borderColor: theme.colors.secondary
  },
  gymCardPressArea: {
    gap: theme.spacing.md
  },
  gymHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: theme.spacing.md
  },
  gymTitleBlock: {
    flex: 1
  },
  gymName: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  gymMeta: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  openBadge: {
    minHeight: 30,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,255,255,0.06)"
  },
  openBadgeActive: {
    backgroundColor: "rgba(71,214,255,0.12)"
  },
  openBadgeMuted: {
    backgroundColor: "rgba(255,255,255,0.06)"
  },
  openBadgeText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800"
  },
  openBadgeTextActive: {
    color: theme.colors.primary
  },
  gymInfoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm
  },
  gymFact: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,255,255,0.06)"
  },
  gymFactText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800"
  },
  gymBestFor: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  amenityRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm
  },
  amenityPill: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,179,176,0.12)"
  },
  amenityText: {
    color: theme.colors.secondary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800"
  },
  communityActionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  composerPanel: {
    gap: theme.spacing.md
  },
  communityTitleInput: {
    minHeight: 48,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.lg,
    color: theme.colors.onSurface,
    backgroundColor: "rgba(255,255,255,0.05)",
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  communityBodyInput: {
    minHeight: 104,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.lg,
    color: theme.colors.onSurface,
    backgroundColor: "rgba(255,255,255,0.05)",
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight,
    textAlignVertical: "top"
  },
  communityPostCard: {
    gap: theme.spacing.md
  },
  communityPostHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  communityAvatar: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full
  },
  communityAvatarText: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800"
  },
  saveButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,255,255,0.06)"
  },
  saveButtonActive: {
    backgroundColor: theme.colors.primaryContainer
  },
  communityImagePreview: {
    minHeight: 128,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    borderRadius: theme.radii.lg
  },
  communityImageText: {
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight,
    textTransform: "uppercase"
  },
  communityPostTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  communityPostBody: {
    marginTop: theme.spacing.xs,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  communityReactionRow: {
    flexDirection: "row",
    gap: theme.spacing.sm
  },
  reactionButton: {
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,255,255,0.06)"
  },
  reactionButtonActive: {
    backgroundColor: "rgba(255,179,176,0.12)"
  },
  reactionText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800"
  },
  reactionTextActive: {
    color: theme.colors.tertiary
  },
  commentPreview: {
    gap: theme.spacing.xs,
    padding: theme.spacing.md,
    borderRadius: theme.radii.lg,
    backgroundColor: "rgba(255,255,255,0.06)"
  },
  commentAuthor: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  commentText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  commentComposer: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingLeft: theme.spacing.md,
    paddingRight: theme.spacing.xs,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  commentInput: {
    flex: 1,
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  commentSendButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primary
  },
  settingsContainer: {
    flex: 1,
    backgroundColor: settingsLightColors.background,
    paddingHorizontal: 0
  },
  settingsScrollContent: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 112
  },
  settingsHeader: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18
  },
  settingsHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  settingsBackButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.86)",
    borderWidth: 1,
    borderColor: settingsLightColors.border,
    shadowColor: "#302047",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 4
  },
  settingsHeaderTitle: {
    color: settingsLightColors.primary,
    fontFamily: "ManropeBold",
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.3
  },
  settingsLoadingCard: {
    minHeight: 86,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: settingsLightColors.border,
    backgroundColor: "rgba(255,255,255,0.85)",
    marginBottom: 16,
    shadowColor: settingsLightColors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 4
  },
  settingsNoticeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.16)",
    backgroundColor: "#EFE8FF",
    marginBottom: 16
  },
  settingsStatusText: {
    flex: 1,
    color: settingsLightColors.textSecondary,
    fontFamily: "BeVietnamPro",
    fontSize: 14,
    lineHeight: 20
  },
  settingsSection: {
    marginBottom: 24
  },
  settingsSectionTitle: {
    color: settingsLightColors.textSecondary,
    fontFamily: "BeVietnamProBold",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
    marginBottom: 8,
    paddingLeft: 4,
    textTransform: "uppercase"
  },
  settingsSectionCard: {
    overflow: "hidden",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: settingsLightColors.border,
    backgroundColor: "rgba(255,255,255,0.85)",
    shadowColor: "#302047",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 4
  },
  settingsPreferenceItem: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(73,68,84,0.09)"
  },
  settingsPreferenceLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  settingsPreferenceCopy: {
    flex: 1
  },
  settingsPreferenceLabel: {
    color: settingsLightColors.primary,
    fontFamily: "ManropeBold",
    fontSize: 14,
    fontWeight: "700"
  },
  settingsPreferenceSubtitle: {
    color: settingsLightColors.textSecondary,
    fontFamily: "BeVietnamPro",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2
  },
  settingsPreferenceRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4
  },
  settingsPreferenceValue: {
    color: settingsLightColors.textSecondary,
    fontFamily: "BeVietnamProBold",
    fontSize: 13,
    fontWeight: "600"
  },
  settingsIconWrap: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    flexShrink: 0
  },
  settingsIconBlue: {
    backgroundColor: "#EFE8FF"
  },
  settingsIconGreen: {
    backgroundColor: "#E7F7F1"
  },
  settingsIconPurple: {
    backgroundColor: "#F1EBFF"
  },
  settingsIconOrange: {
    backgroundColor: "#FFF4D6"
  },
  settingsIconRed: {
    backgroundColor: "#FDE8E8"
  },
  settingsIconGray: {
    backgroundColor: "#F0EBF8"
  },
  settingsUnitToggle: {
    flexDirection: "row",
    padding: 3,
    borderRadius: 999,
    backgroundColor: "#F0EBF8"
  },
  settingsUnitButton: {
    minWidth: 64,
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999
  },
  settingsUnitButtonActive: {
    backgroundColor: settingsLightColors.accent
  },
  settingsUnitText: {
    color: settingsLightColors.textSecondary,
    fontFamily: "BeVietnamProBold",
    fontSize: 12,
    fontWeight: "800"
  },
  settingsUnitTextActive: {
    color: "#ffffff"
  },
  settingsOptionList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 14
  },
  settingsOptionPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: settingsLightColors.border,
    backgroundColor: "#F0EBF8"
  },
  settingsOptionPillActive: {
    borderColor: settingsLightColors.accent,
    backgroundColor: settingsLightColors.accent
  },
  settingsLanguageOption: {
    width: "100%",
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: settingsLightColors.border,
    borderRadius: 12,
    backgroundColor: "#F7F3FA"
  },
  settingsLanguageOptionActive: {
    borderColor: "rgba(107,56,212,0.3)",
    backgroundColor: "#EFE8FF"
  },
  settingsLanguageCopy: {
    flex: 1
  },
  settingsRadio: {
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#D8D1E5",
    borderRadius: 11
  },
  settingsRadioSelected: {
    borderColor: settingsLightColors.accent
  },
  settingsRadioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: settingsLightColors.accent
  },
  settingsOptionText: {
    color: settingsLightColors.textSecondary,
    fontFamily: "BeVietnamProBold",
    fontSize: 12,
    fontWeight: "800"
  },
  settingsOptionTextActive: {
    color: "#ffffff"
  },
  settingsMenuItem: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(73,68,84,0.09)"
  },
  settingsMenuItemDanger: {
    backgroundColor: "rgba(248,113,113,0.06)"
  },
  settingsMenuLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  settingsMenuLabel: {
    color: settingsLightColors.primary,
    fontFamily: "ManropeBold",
    fontSize: 14,
    fontWeight: "700"
  },
  settingsMenuLabelDanger: {
    color: settingsLightColors.danger
  },
  settingsMenuRightText: {
    color: settingsLightColors.accent,
    fontFamily: "BeVietnamProBold",
    fontSize: 12,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  settingsDisabled: {
    opacity: 0.48
  },
  settingsSignOutButton: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: settingsLightColors.border,
    backgroundColor: "rgba(255,255,255,0.85)",
    marginTop: 8,
    shadowColor: settingsLightColors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 4
  },
  settingsSignOutText: {
    color: settingsLightColors.danger,
    fontFamily: "BeVietnamProBold",
    fontSize: 14,
    fontWeight: "800"
  },
  settingsVersionContainer: {
    alignItems: "center",
    paddingTop: 18
  },
  settingsVersionText: {
    color: settingsLightColors.textMuted,
    fontFamily: "BeVietnamProBold",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.5,
    textTransform: "uppercase"
  },
  settingsVersionSubtext: {
    color: "rgba(73,68,84,0.5)",
    fontFamily: "BeVietnamPro",
    fontSize: 10,
    letterSpacing: 1,
    marginTop: 4,
    textTransform: "uppercase"
  },
  settingsResetButton: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    marginTop: 12
  },
  settingsResetText: {
    color: settingsLightColors.accent,
    fontFamily: "BeVietnamProBold",
    fontSize: 13,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  settingsModalOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "rgba(26,26,46,0.28)"
  },
  settingsModalCard: {
    width: "100%",
    maxWidth: 420,
    padding: 22,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: settingsLightColors.border,
    backgroundColor: "rgba(255,255,255,0.94)"
  },
  settingsModalTitle: {
    color: settingsLightColors.primary,
    fontFamily: "ManropeExtraBold",
    fontSize: 24,
    fontWeight: "900"
  },
  settingsModalText: {
    color: settingsLightColors.textSecondary,
    fontFamily: "BeVietnamPro",
    fontSize: 15,
    lineHeight: 22,
    marginTop: 10
  },
  settingsModalActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 20
  },
  settingsModalButton: {
    flex: 1
  },
  settingsModalDangerButton: {
    backgroundColor: settingsLightColors.danger
  },
  settingsTimeModalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(26,26,46,0.28)"
  },
  settingsTimeModalCard: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: settingsLightColors.border,
    backgroundColor: "rgba(255,255,255,0.96)",
    shadowColor: settingsLightColors.primary,
    shadowOffset: { width: 0, height: -12 },
    shadowOpacity: 0.12,
    shadowRadius: 28,
    elevation: 12
  },
  settingsTimeModalHandle: {
    width: 44,
    height: 5,
    alignSelf: "center",
    borderRadius: 999,
    backgroundColor: "#CBD5E1",
    marginBottom: 18
  },
  settingsTimeModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    marginBottom: 18
  },
  settingsTimeModalTitle: {
    color: settingsLightColors.primary,
    fontFamily: "ManropeExtraBold",
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: -0.3
  },
  settingsTimeModalSubtitle: {
    color: settingsLightColors.accent,
    fontFamily: "BeVietnamProBold",
    fontSize: 13,
    fontWeight: "800",
    marginTop: 3
  },
  settingsTimeCloseButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: "#F0EBF8",
    borderWidth: 1,
    borderColor: settingsLightColors.border
  },
  settingsTimePickerGrid: {
    flexDirection: "row",
    gap: 10
  },
  settingsTimeColumn: {
    flex: 1,
    minHeight: 202,
    maxHeight: 230,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: settingsLightColors.border,
    backgroundColor: "#F7F3FA",
    overflow: "hidden"
  },
  settingsTimeColumnLabel: {
    color: settingsLightColors.textSecondary,
    fontFamily: "BeVietnamProBold",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
    paddingHorizontal: 10,
    paddingTop: 12,
    paddingBottom: 8,
    textAlign: "center",
    textTransform: "uppercase"
  },
  settingsTimeColumnContent: {
    gap: 6,
    paddingHorizontal: 8,
    paddingBottom: 12
  },
  settingsTimeOption: {
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12
  },
  settingsTimeOptionActive: {
    backgroundColor: settingsLightColors.accent,
    shadowColor: settingsLightColors.accent,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 4
  },
  settingsTimeOptionText: {
    color: settingsLightColors.textSecondary,
    fontFamily: "ManropeBold",
    fontSize: 15,
    fontWeight: "800"
  },
  settingsTimeOptionTextActive: {
    color: "#ffffff"
  },
  settingsTimeModalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 18
  },
  settingsTimeSecondaryButton: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: settingsLightColors.border,
    backgroundColor: "#F0EBF8"
  },
  settingsTimeSecondaryText: {
    color: settingsLightColors.textSecondary,
    fontFamily: "BeVietnamProBold",
    fontSize: 14,
    fontWeight: "900"
  },
  settingsTimePrimaryButton: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: settingsLightColors.primary
  },
  settingsTimePrimaryText: {
    color: "#ffffff",
    fontFamily: "BeVietnamProBold",
    fontSize: 14,
    fontWeight: "900"
  },
  settingsPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }]
  },
  settingsBottomSpacer: {
    height: 20
  },
  scannerStatusText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  emptyText: {
    paddingVertical: theme.spacing.md,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight,
    textAlign: "center"
  },
  section: {
    gap: theme.spacing.md
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.outlineVariant
  },
  actions: {
    gap: theme.spacing.sm
  }
});
