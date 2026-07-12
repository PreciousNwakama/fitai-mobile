import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import {
  Bell,
  Bot,
  CalendarDays,
  Camera,
  ChevronLeft,
  Dumbbell,
  FileText,
  Flame,
  Globe2,
  HeartPulse,
  Clock3,
  Bookmark,
  Heart,
  Image,
  PieChart,
  Languages,
  MapPin,
  MessageCircle,
  Navigation,
  Plus,
  Salad,
  ScanBarcode,
  Scale,
  Search,
  Send,
  Settings,
  ShieldAlert,
  Sparkles,
  Star,
  UsersRound,
  type LucideIcon
} from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { AppScreen, Card, IconButton, ListRow, MacroBar, MetricCard, PrimaryButton, ProgressRing, SectionHeader, SecondaryButton, ToggleRow } from "../components";
import { buildActivityCalendar, buildActivityTimeline, getCurrentWeekBounds } from "../data/activityCalendar";
import { askAICoach } from "../data/aiCoach";
import { buildBodyReport } from "../data/bodyReport";
import { clearSyncedCalendarEvents, getCalendarSyncStatus, syncActivityToDeviceCalendar, type CalendarSyncStatus } from "../data/calendarSync";
import { useAuth } from "../data/auth";
import { createChatMessage, loadChatHistory, type ChatMessage } from "../data/chatRepository";
import { addCommunityComment, communityCategories, createCommunityPost, filterCommunityPosts, formatCommunityTime, loadCommunityPosts, toggleCommunityLike, toggleCommunitySave, type CommunityCategory, type CommunityPost } from "../data/community";
import { createFoodLog, loadFoodLogsInRange, loadTodayFoodLogs, type FoodLog, type MealType } from "../data/foodLogsRepository";
import { buildDirectionsUrl, filterGymLocations, getGymLocationsWithStatus, gymCategories, type GymCategory, type GymWithStatus } from "../data/gymFinder";
import { loadHealthSyncStatus, resetHealthPreviewData, syncPreviewHealthData, type HealthSyncStatus } from "../data/healthSync";
import { analyzeFoodLogs, dailyNutritionTargets } from "../data/nutritionAnalysis";
import { lookupFoodByBarcode, type ScannedFoodProduct } from "../data/openFoodFacts";
import { defaultPreferences, languageOptions, loadPreferences, resetPreferences, savePreferences, unitOptions, type AppPreferences } from "../data/preferences";
import { useProfile } from "../data/profile";
import { cancelLocalReminders, getLocalReminderStatus, syncLocalReminders, type LocalReminderStatus } from "../data/reminders";
import { loadWorkoutsInRange, type WorkoutLog } from "../data/workoutsRepository";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

type FeatureRow = {
  icon: LucideIcon;
  title: string;
  subtitle: string;
};

type FeatureStat = {
  label: string;
  value: string;
};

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
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return (
    <AppScreen contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label="Go back" color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>FitAI</Text>
      </View>

      <Card style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={[styles.heroIcon, { backgroundColor: accentColor }]}>
            <Icon color={theme.colors.onPrimary} size={28} />
          </View>
          <ProgressRing progress={progress} value={`${Math.round(progress * 100)}%`} label="mapped" size={108} />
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
          <Text style={styles.statusTitle}>Placeholder status</Text>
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
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, isConfigured } = useAuth();
  const { profile } = useProfile();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const loadMessages = useCallback(async () => {
    if (!user || !isConfigured) {
      setMessages([]);
      return;
    }

    setLoading(true);
    setError(undefined);

    try {
      setMessages(await loadChatHistory(user.id));
    } catch (loadError) {
      setError(getErrorMessage(loadError, "Could not load AI coach history."));
    } finally {
      setLoading(false);
    }
  }, [isConfigured, user]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  const coachContext = useMemo(
    () => ({
      profile,
      recentMessages: messages.slice(-8).map(({ role, content }) => ({ role, content }))
    }),
    [messages, profile]
  );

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
      const userMessage = await createChatMessage({
        userId: user.id,
        role: "user",
        content: prompt
      });

      if (userMessage) {
        setMessages((current) => [...current, userMessage]);
      }

      const reply = await askAICoach(prompt, {
        ...coachContext,
        recentMessages: [...coachContext.recentMessages, { role: "user" as const, content: prompt }]
      });

      const assistantMessage = await createChatMessage({
        userId: user.id,
        role: "assistant",
        content: reply
      });

      if (assistantMessage) {
        setMessages((current) => [...current, assistantMessage]);
      }
    } catch (sendError) {
      setError(getErrorMessage(sendError, "AI coach is not ready yet."));
    } finally {
      setSending(false);
    }
  }

  return (
    <AppScreen contentStyle={styles.chatScreen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label="Go back" color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>AI Coach</Text>
      </View>

      <Card style={styles.chatHeroCard}>
        <View style={styles.heroTop}>
          <View style={[styles.heroIcon, { backgroundColor: theme.colors.secondary }]}>
            <Bot color={theme.colors.onPrimary} size={28} />
          </View>
          <View style={styles.chatHeroCopy}>
            <Text style={[styles.eyebrow, { color: theme.colors.secondary }]}>FitAI Coach</Text>
            <Text style={styles.chatTitle}>Ask about meals, workouts, or your goal.</Text>
            <Text style={styles.chatSubtitle}>Guidance is informational and should not replace medical advice.</Text>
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
            <Text style={styles.statusTitle}>Sign in required</Text>
            <Text style={styles.statusText}>Create an account or sign in to save chat history and use the AI coach.</Text>
          </View>
        </Card>
      ) : null}

      <View style={styles.chatMessages}>
        {loading ? (
          <View style={styles.chatLoading}>
            <ActivityIndicator color={theme.colors.primary} />
            <Text style={styles.chatMetaText}>Loading coach history...</Text>
          </View>
        ) : messages.length ? (
          messages.map((message) => <ChatBubble key={message.id} message={message} />)
        ) : (
          <Card style={styles.emptyChatCard}>
            <Sparkles color={theme.colors.secondary} size={22} />
            <View style={styles.statusCopy}>
              <Text style={styles.statusTitle}>Start with a practical question</Text>
              <Text style={styles.statusText}>Try asking how to adjust protein today, what workout fits your goal, or how to recover after training.</Text>
            </View>
          </Card>
        )}

        {sending ? (
          <View style={styles.assistantThinking}>
            <ActivityIndicator color={theme.colors.secondary} />
            <Text style={styles.chatMetaText}>FitAI is thinking...</Text>
          </View>
        ) : null}
      </View>

      <Card style={styles.chatComposer}>
        <TextInput
          multiline
          placeholder="Ask FitAI..."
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
          <Text style={styles.sendButtonText}>{sending ? "..." : "Send"}</Text>
        </Pressable>
      </Card>
    </AppScreen>
  );
}

function ChatBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";

  return (
    <View style={[styles.chatBubbleRow, isUser && styles.chatBubbleRowUser]}>
      <View style={[styles.chatBubble, isUser ? styles.userBubble : styles.assistantBubble]}>
        <Text style={[styles.chatBubbleLabel, isUser && styles.userBubbleLabel]}>
          {isUser ? "You" : "FitAI"}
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
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { profile, loading, error } = useProfile();
  const report = useMemo(() => buildBodyReport(profile), [profile]);

  return (
    <AppScreen contentStyle={styles.analysisScreen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label="Go back" color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>Body Report</Text>
      </View>

      <Card style={styles.chatHeroCard}>
        <View style={styles.heroTop}>
          <View style={[styles.heroIcon, { backgroundColor: theme.colors.primary }]}>
            <FileText color={theme.colors.onPrimary} size={28} />
          </View>
          <View style={styles.chatHeroCopy}>
            <Text style={[styles.eyebrow, { color: theme.colors.primary }]}>Body Snapshot</Text>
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
            <Text style={styles.statusTitle}>More profile data needed</Text>
            <Text style={styles.statusText}>{report.insight}</Text>
          </View>
        </Card>
      ) : null}

      <View style={styles.statGrid}>
        <MetricCard icon={Scale} label="BMI" value={report.bmi ? `${report.bmi}` : "--"} unit={report.bmiCategory} color={theme.colors.primary} style={styles.statMetricCard} />
        <MetricCard icon={Flame} label="TDEE" value={report.tdee ? `${report.tdee}` : "--"} unit="kcal" color="#f97316" style={styles.statMetricCard} />
      </View>

      <View style={styles.statGrid}>
        <MetricCard icon={HeartPulse} label="BMR" value={report.bmr ? `${report.bmr}` : "--"} unit="kcal" color={theme.colors.secondary} style={styles.statMetricCard} />
        <MetricCard icon={Dumbbell} label="Goal" value={profile.goal ?? "--"} color={theme.colors.tertiary} style={styles.statMetricCard} />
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
          <Text style={styles.statusTitle}>FitAI Interpretation</Text>
          <Text style={styles.statusText}>{report.insight}</Text>
        </View>
      </Card>

      <Card style={styles.statusCard}>
        <ShieldAlert color={theme.colors.tertiary} size={22} />
        <View style={styles.statusCopy}>
          <Text style={styles.statusTitle}>Wellness note</Text>
          <Text style={styles.statusText}>These estimates are general planning tools, not a medical diagnosis. PDF export can come later as a premium-style feature.</Text>
        </View>
      </Card>
    </AppScreen>
  );
}

export function ActivityCalendarScreen() {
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
        <IconButton icon={ChevronLeft} label="Go back" color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>Activity Calendar</Text>
      </View>

      <Card style={styles.chatHeroCard}>
        <View style={styles.heroTop}>
          <View style={[styles.heroIcon, { backgroundColor: theme.colors.tertiary }]}>
            <CalendarDays color={theme.colors.onPrimary} size={28} />
          </View>
          <View style={styles.chatHeroCopy}>
            <Text style={[styles.eyebrow, { color: theme.colors.tertiary }]}>Weekly Activity</Text>
            <Text style={styles.chatTitle}>Food and workouts in one view.</Text>
            <Text style={styles.chatSubtitle}>Free calendar view from your saved Fuel and Move logs.</Text>
          </View>
        </View>
      </Card>

      {!user ? (
        <Card style={styles.statusCard}>
          <ShieldAlert color={theme.colors.tertiary} size={22} />
          <View style={styles.statusCopy}>
            <Text style={styles.statusTitle}>Sign in required</Text>
            <Text style={styles.statusText}>Sign in to see your saved weekly activity.</Text>
          </View>
        </Card>
      ) : null}

      {calendarError ? <Text style={styles.chatErrorText}>{calendarError}</Text> : null}

      <View style={styles.statGrid}>
        <MetricCard icon={Dumbbell} label="Workouts" value={`${workouts.length}`} unit="week" color={theme.colors.tertiary} style={styles.statMetricCard} />
        <MetricCard icon={Salad} label="Foods" value={`${foodLogs.length}`} unit="logged" color={theme.colors.primary} style={styles.statMetricCard} />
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
            {calendarSyncStatus?.supported ? "Device Calendar Sync" : "Browser Preview Mode"}
          </Text>
          <Text style={styles.statusText}>
            {calendarSyncStatus?.message ?? "Checking calendar sync support..."}
          </Text>
        </View>
      </Card>

      <View style={styles.actions}>
        <PrimaryButton
          disabled={!calendarSyncStatus?.supported || syncingCalendar || syncableCount === 0}
          onPress={handleCalendarSync}
        >
          {syncingCalendar ? "Syncing Calendar..." : `Sync This Week (${syncableCount})`}
        </PrimaryButton>
        <SecondaryButton disabled={!calendarSyncStatus?.supported || syncingCalendar} onPress={handleClearCalendarSync}>
          Remove Synced Events
        </SecondaryButton>
      </View>
    </AppScreen>
  );
}

export function GymFinderScreen() {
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
  const averageRating = gyms.reduce((sum, gym) => sum + gym.rating, 0) / gyms.length;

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
        <IconButton icon={ChevronLeft} label="Go back" color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>Gym Finder</Text>
      </View>

      <Card style={styles.chatHeroCard}>
        <View style={styles.heroTop}>
          <View style={[styles.heroIcon, { backgroundColor: theme.colors.secondary }]}>
            <MapPin color={theme.colors.onPrimary} size={28} />
          </View>
          <View style={styles.chatHeroCopy}>
            <Text style={[styles.eyebrow, { color: theme.colors.secondary }]}>Nearby Training</Text>
            <Text style={styles.chatTitle}>Find a place that fits today's workout.</Text>
            <Text style={styles.chatSubtitle}>Preview listings for now. Live location and Places API can be added near launch.</Text>
          </View>
        </View>
      </Card>

      <View style={styles.statGrid}>
        <MetricCard icon={MapPin} label="Nearby" value={`${gyms.length}`} unit="spots" color={theme.colors.secondary} style={styles.statMetricCard} />
        <MetricCard icon={Star} label="Rating" value={averageRating.toFixed(1)} unit="avg" color={theme.colors.tertiary} style={styles.statMetricCard} />
      </View>

      <Card style={styles.mapPreviewCard}>
        <SectionHeader title="Map Preview" actionLabel={`${openCount} open`} />
        <View style={styles.mapCanvas}>
          <View style={[styles.mapRoad, styles.mapRoadPrimary]} />
          <View style={[styles.mapRoad, styles.mapRoadSecondary]} />
          <View style={styles.mapCenterPulse}>
            <Text style={styles.mapCenterText}>You</Text>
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
            placeholder="Search gyms, studios, recovery..."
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
              {gym.openNow ? "Open" : "Closed"}
            </Text>
          </View>
        </View>

        <View style={styles.gymInfoGrid}>
          <GymFact icon={MapPin} label={`${gym.distanceMiles.toFixed(1)} mi`} />
          <GymFact icon={Star} label={`${gym.rating} (${gym.reviewCount})`} />
          <GymFact icon={Clock3} label={gym.statusLabel} />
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

      <SecondaryButton onPress={onDirections}>Open Directions</SecondaryButton>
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
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<CommunityCategory>("All");
  const [composerOpen, setComposerOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [draftCategory, setDraftCategory] = useState<Exclude<CommunityCategory, "All">>("Progress");
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [feedStatus, setFeedStatus] = useState<string>();

  const authorName = user?.email?.split("@")[0] || "FitAI Member";
  const filteredPosts = useMemo(() => filterCommunityPosts(posts, selectedCategory), [posts, selectedCategory]);
  const totalComments = posts.reduce((total, post) => total + post.comments.length, 0);
  const savedCount = posts.filter((post) => post.saved).length;

  useEffect(() => {
    let active = true;

    void loadCommunityPosts().then((nextPosts) => {
      if (active) {
        setPosts(nextPosts);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  async function handleCreatePost() {
    const title = draftTitle.trim();
    const body = draftBody.trim();

    if (!title || !body) {
      setFeedStatus("Add a title and a short update before posting.");
      return;
    }

    const nextPosts = await createCommunityPost({
      authorName,
      category: draftCategory,
      title,
      body
    });
    setPosts(nextPosts);
    setDraftTitle("");
    setDraftBody("");
    setComposerOpen(false);
    setSelectedCategory("All");
    setFeedStatus("Posted locally on this device.");
  }

  async function handleLike(postId: string) {
    setPosts(await toggleCommunityLike(postId));
  }

  async function handleSave(postId: string) {
    setPosts(await toggleCommunitySave(postId));
  }

  async function handleAddComment(postId: string) {
    const text = commentDrafts[postId]?.trim();
    if (!text) {
      return;
    }

    setPosts(await addCommunityComment(postId, authorName, text));
    setCommentDrafts((current) => ({
      ...current,
      [postId]: ""
    }));
  }

  return (
    <AppScreen contentStyle={styles.analysisScreen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label="Go back" color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>Community</Text>
      </View>

      <Card style={styles.chatHeroCard}>
        <View style={styles.heroTop}>
          <View style={[styles.heroIcon, { backgroundColor: theme.colors.primary }]}>
            <UsersRound color={theme.colors.onPrimary} size={28} />
          </View>
          <View style={styles.chatHeroCopy}>
            <Text style={[styles.eyebrow, { color: theme.colors.primary }]}>Wellness Circle</Text>
            <Text style={styles.chatTitle}>Share wins, meals, workouts, and momentum.</Text>
            <Text style={styles.chatSubtitle}>Local preview feed for now. Realtime posts and image uploads can come later.</Text>
          </View>
        </View>
      </Card>

      <View style={styles.statGrid}>
        <MetricCard icon={UsersRound} label="Posts" value={`${posts.length}`} unit="local" color={theme.colors.primary} style={styles.statMetricCard} />
        <MetricCard icon={MessageCircle} label="Comments" value={`${totalComments}`} unit="total" color={theme.colors.secondary} style={styles.statMetricCard} />
      </View>

      <Card style={styles.analysisCard}>
        <View style={styles.communityActionRow}>
          <View style={styles.statusCopy}>
            <Text style={styles.statusTitle}>Posting as {authorName}</Text>
            <Text style={styles.statusText}>{savedCount} saved post{savedCount === 1 ? "" : "s"} on this device.</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={() => setComposerOpen((open) => !open)} style={styles.compactIconButton}>
            <Plus color={theme.colors.onPrimary} size={20} />
          </Pressable>
        </View>

        {composerOpen ? (
          <View style={styles.composerPanel}>
            <View style={styles.optionGrid}>
              {communityCategories.filter((category) => category !== "All").map((category) => (
                <PreferenceChip
                  key={category}
                  label={category}
                  selected={draftCategory === category}
                  onPress={() => setDraftCategory(category)}
                />
              ))}
            </View>
            <TextInput
              value={draftTitle}
              onChangeText={setDraftTitle}
              placeholder="Post title"
              placeholderTextColor={theme.colors.onSurfaceVariant}
              style={styles.communityTitleInput}
            />
            <TextInput
              multiline
              value={draftBody}
              onChangeText={setDraftBody}
              placeholder="Share a quick update..."
              placeholderTextColor={theme.colors.onSurfaceVariant}
              style={styles.communityBodyInput}
            />
            <PrimaryButton onPress={handleCreatePost}>Post Update</PrimaryButton>
          </View>
        ) : null}
      </Card>

      <Card style={styles.analysisCard}>
        <SectionHeader title="Feed Filters" actionLabel={selectedCategory} />
        <View style={styles.optionGrid}>
          {communityCategories.map((category) => (
            <PreferenceChip
              key={category}
              label={category}
              selected={selectedCategory === category}
              onPress={() => setSelectedCategory(category)}
            />
          ))}
        </View>
      </Card>

      {feedStatus ? <Text style={styles.scannerStatusText}>{feedStatus}</Text> : null}

      <View style={styles.section}>
        <SectionHeader title="Latest Posts" actionLabel={`${filteredPosts.length} shown`} />
        {filteredPosts.length ? (
          filteredPosts.map((post) => (
            <CommunityPostCard
              key={post.id}
              post={post}
              commentDraft={commentDrafts[post.id] ?? ""}
              onCommentDraftChange={(text) => setCommentDrafts((current) => ({ ...current, [post.id]: text }))}
              onLike={() => handleLike(post.id)}
              onSave={() => handleSave(post.id)}
              onAddComment={() => handleAddComment(post.id)}
            />
          ))
        ) : (
          <Card>
            <Text style={styles.emptyText}>No posts in this category yet. Start the conversation with a quick update.</Text>
          </Card>
        )}
      </View>

      <Card style={styles.statusCard}>
        <ShieldAlert color={theme.colors.primary} size={22} />
        <View style={styles.statusCopy}>
          <Text style={styles.statusTitle}>Community safety later</Text>
          <Text style={styles.statusText}>This local feed previews the experience. Before launch, public community needs auth-backed posts, image moderation, reporting, and privacy controls.</Text>
        </View>
      </Card>
    </AppScreen>
  );
}

function CommunityPostCard({
  post,
  commentDraft,
  onCommentDraftChange,
  onLike,
  onSave,
  onAddComment
}: {
  post: CommunityPost;
  commentDraft: string;
  onCommentDraftChange: (text: string) => void;
  onLike: () => void;
  onSave: () => void;
  onAddComment: () => void;
}) {
  const latestComment = post.comments.at(-1);

  return (
    <Card style={styles.communityPostCard}>
      <View style={styles.communityPostHeader}>
        <View style={[styles.communityAvatar, { backgroundColor: post.accentColor }]}>
          <Text style={styles.communityAvatarText}>{post.authorInitials}</Text>
        </View>
        <View style={styles.statusCopy}>
          <Text style={styles.gymName}>{post.authorName}</Text>
          <Text style={styles.gymMeta}>{post.category} - {formatCommunityTime(post.createdAt)} ago</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={onSave} style={[styles.saveButton, post.saved && styles.saveButtonActive]}>
          <Bookmark color={post.saved ? theme.colors.onPrimary : theme.colors.onSurfaceVariant} size={18} fill={post.saved ? theme.colors.onPrimary : "transparent"} />
        </Pressable>
      </View>

      <View style={[styles.communityImagePreview, { backgroundColor: `${post.accentColor}18` }]}>
        <Image color={post.accentColor} size={24} />
        <Text style={[styles.communityImageText, { color: post.accentColor }]}>{post.category}</Text>
      </View>

      <View>
        <Text style={styles.communityPostTitle}>{post.title}</Text>
        <Text style={styles.communityPostBody}>{post.body}</Text>
      </View>

      <View style={styles.communityReactionRow}>
        <Pressable accessibilityRole="button" onPress={onLike} style={[styles.reactionButton, post.liked && styles.reactionButtonActive]}>
          <Heart color={post.liked ? theme.colors.tertiary : theme.colors.onSurfaceVariant} size={18} fill={post.liked ? theme.colors.tertiary : "transparent"} />
          <Text style={[styles.reactionText, post.liked && styles.reactionTextActive]}>{post.likes}</Text>
        </Pressable>
        <View style={styles.reactionButton}>
          <MessageCircle color={theme.colors.onSurfaceVariant} size={18} />
          <Text style={styles.reactionText}>{post.comments.length}</Text>
        </View>
      </View>

      {latestComment ? (
        <View style={styles.commentPreview}>
          <Text style={styles.commentAuthor}>{latestComment.authorName}</Text>
          <Text style={styles.commentText}>{latestComment.text}</Text>
        </View>
      ) : null}

      <View style={styles.commentComposer}>
        <TextInput
          value={commentDraft}
          onChangeText={onCommentDraftChange}
          placeholder="Add a supportive comment..."
          placeholderTextColor={theme.colors.onSurfaceVariant}
          style={styles.commentInput}
        />
        <Pressable accessibilityRole="button" onPress={onAddComment} style={styles.commentSendButton}>
          <Send color={theme.colors.onPrimary} size={16} />
        </Pressable>
      </View>
    </Card>
  );
}

export function SettingsLanguageScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<AppPreferences>(defaultPreferences);
  const [loadingPreferences, setLoadingPreferences] = useState(true);
  const [reminderStatus, setReminderStatus] = useState<LocalReminderStatus>();
  const [syncingReminders, setSyncingReminders] = useState(false);
  const [healthSyncStatus, setHealthSyncStatus] = useState<HealthSyncStatus>();
  const [syncingHealth, setSyncingHealth] = useState(false);
  const [settingsStatus, setSettingsStatus] = useState<string | undefined>();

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

    if (options.syncReminders) {
      setSyncingReminders(true);
      const nextReminderStatus = await syncLocalReminders(nextPreferences, {
        requestPermission: options.requestReminderPermission
      });
      setReminderStatus(nextReminderStatus);
      setSyncingReminders(false);
      setSettingsStatus(nextReminderStatus.message);
      return;
    }

    const nextHealthSyncStatus = await loadHealthSyncStatus(nextPreferences);
    setHealthSyncStatus(nextHealthSyncStatus);
    setSettingsStatus("Preferences saved on this device.");
  }

  async function handleResetPreferences() {
    const nextPreferences = await resetPreferences();
    setPreferences(nextPreferences);
    const [nextReminderStatus, nextHealthSyncStatus] = await Promise.all([
      syncLocalReminders(nextPreferences),
      resetHealthPreviewData(nextPreferences)
    ]);
    setReminderStatus(nextReminderStatus);
    setHealthSyncStatus(nextHealthSyncStatus);
    setSettingsStatus("Preferences reset to defaults.");
  }

  function setPreference<K extends keyof AppPreferences>(key: K, value: AppPreferences[K]) {
    const nextPreferences: AppPreferences = {
      ...preferences,
      [key]: value
    };
    const isReminderPreference = key === "dailySummary" || key === "workoutReminders" || key === "mealReminders";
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
    const nextReminderStatus = await syncLocalReminders(preferences, { requestPermission: true });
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
    setSettingsStatus("Health preview data reset.");
    setSyncingHealth(false);
  }

  return (
    <AppScreen contentStyle={styles.analysisScreen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} label="Go back" color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>Settings</Text>
      </View>

      <Card style={styles.chatHeroCard}>
        <View style={styles.heroTop}>
          <View style={[styles.heroIcon, { backgroundColor: theme.colors.onSurfaceVariant }]}>
            <Settings color={theme.colors.onPrimary} size={28} />
          </View>
          <View style={styles.chatHeroCopy}>
            <Text style={[styles.eyebrow, { color: theme.colors.onSurfaceVariant }]}>Preferences</Text>
            <Text style={styles.chatTitle}>Language, units, and reminders.</Text>
            <Text style={styles.chatSubtitle}>Saved locally for now. Account sync can come later with a profile schema update.</Text>
          </View>
        </View>
      </Card>

      {loadingPreferences ? (
        <View style={styles.lookupLoading}>
          <ActivityIndicator color={theme.colors.primary} />
          <Text style={styles.chatMetaText}>Loading preferences...</Text>
        </View>
      ) : null}

      {settingsStatus ? <Text style={styles.scannerStatusText}>{settingsStatus}</Text> : null}

      <Card style={styles.analysisCard}>
        <SectionHeader title="Language" actionLabel={preferences.language} />
        <View style={styles.optionGrid}>
          {languageOptions.map((language) => (
            <PreferenceChip
              key={language}
              label={language}
              selected={preferences.language === language}
              onPress={() => setPreference("language", language)}
            />
          ))}
        </View>
      </Card>

      <Card style={styles.analysisCard}>
        <SectionHeader title="Units" actionLabel={preferences.units} />
        <View style={styles.optionGrid}>
          {unitOptions.map((units) => (
            <PreferenceChip
              key={units}
              label={units}
              selected={preferences.units === units}
              onPress={() => setPreference("units", units)}
            />
          ))}
        </View>
      </Card>

      <View style={styles.section}>
        <SectionHeader title="Notifications" actionLabel="Local" />
        <Card>
          <ToggleRow icon={Bell} title="Daily summary" subtitle="Evening check-in at 8:30 PM." value={preferences.dailySummary} onValueChange={(value) => setPreference("dailySummary", value)} />
          <View style={styles.divider} />
          <ToggleRow icon={Dumbbell} title="Workout reminders" subtitle="Morning movement reminder at 7:30 AM." value={preferences.workoutReminders} onValueChange={(value) => setPreference("workoutReminders", value)} />
          <View style={styles.divider} />
          <ToggleRow icon={Salad} title="Meal reminders" subtitle="Midday food logging reminder at 12:30 PM." value={preferences.mealReminders} onValueChange={(value) => setPreference("mealReminders", value)} />
        </Card>
      </View>

      <Card style={styles.statusCard}>
        <Bell color={reminderStatus?.supported ? theme.colors.primary : theme.colors.onSurfaceVariant} size={22} />
        <View style={styles.statusCopy}>
          <Text style={styles.statusTitle}>
            {reminderStatus?.supported ? "Local Reminder Status" : "Browser Preview Mode"}
          </Text>
          <Text style={styles.statusText}>
            {reminderStatus?.message ?? "Checking reminder support..."}
          </Text>
        </View>
      </Card>

      <View style={styles.actions}>
        <PrimaryButton
          disabled={!reminderStatus?.supported || syncingReminders || (!preferences.dailySummary && !preferences.workoutReminders && !preferences.mealReminders)}
          onPress={handleSyncReminders}
        >
          {syncingReminders ? "Syncing Reminders..." : "Sync Local Reminders"}
        </PrimaryButton>
        <SecondaryButton disabled={!reminderStatus?.supported || syncingReminders} onPress={handleCancelReminders}>
          Cancel Scheduled Reminders
        </SecondaryButton>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Connected Apps" actionLabel="Later" />
        <Card>
          <ToggleRow icon={HeartPulse} title="HealthKit" subtitle="Apple Health preference for iPhone builds." value={preferences.healthKitEnabled} onValueChange={(value) => setPreference("healthKitEnabled", value)} />
          <View style={styles.divider} />
          <ToggleRow icon={Globe2} title="Health Connect" subtitle="Android step sync for supported phone builds." value={preferences.healthConnectEnabled} onValueChange={(value) => setPreference("healthConnectEnabled", value)} />
        </Card>
      </View>

      <Card style={styles.statusCard}>
        <HeartPulse color={healthSyncStatus?.connected ? theme.colors.primary : theme.colors.onSurfaceVariant} size={22} />
        <View style={styles.statusCopy}>
          <Text style={styles.statusTitle}>
            {healthSyncStatus?.source ?? "Manual"} Health Sync
          </Text>
          <Text style={styles.statusText}>
            {healthSyncStatus?.message ?? "Checking health sync status..."}
          </Text>
        </View>
      </Card>

      <View style={styles.actions}>
        <PrimaryButton disabled={syncingHealth} onPress={handleSyncPreviewHealth}>
          {syncingHealth ? "Syncing Steps..." : "Sync Steps"}
        </PrimaryButton>
        <SecondaryButton disabled={syncingHealth} onPress={handleResetHealthPreview}>
          Reset Step Preview
        </SecondaryButton>
      </View>

      <Card style={styles.statusCard}>
        <ShieldAlert color={theme.colors.onSurfaceVariant} size={22} />
        <View style={styles.statusCopy}>
          <Text style={styles.statusTitle}>Free-first settings</Text>
          <Text style={styles.statusText}>Step sync uses HealthKit on iOS, Health Connect on Android, and manual entry as the free fallback.</Text>
        </View>
      </Card>

      <SecondaryButton onPress={handleResetPreferences}>Reset Preferences</SecondaryButton>
    </AppScreen>
  );
}

export function FoodScannerScreen() {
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
      const nextProduct = await lookupFoodByBarcode(barcode);
      setProduct(nextProduct);

      if (!nextProduct) {
        setScannerError("No nutrition data found for this barcode yet.");
      }
    } catch (lookupError) {
      setScannerError(getErrorMessage(lookupError, "Food lookup failed."));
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
      setScannerError("Saved to today's Fuel log.");
    } catch (saveError) {
      setScannerError(getErrorMessage(saveError, "Could not save scanned food."));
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
        <IconButton icon={ChevronLeft} label="Go back" color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>Food Scanner</Text>
      </View>

      <Card style={styles.chatHeroCard}>
        <View style={styles.heroTop}>
          <View style={[styles.heroIcon, { backgroundColor: theme.colors.tertiary }]}>
            <ScanBarcode color={theme.colors.onPrimary} size={28} />
          </View>
          <View style={styles.chatHeroCopy}>
            <Text style={[styles.eyebrow, { color: theme.colors.tertiary }]}>Barcode Scanner</Text>
            <Text style={styles.chatTitle}>Scan packaged foods.</Text>
            <Text style={styles.chatSubtitle}>Scan a barcode, confirm nutrition from Open Food Facts, then save it to today's Fuel log.</Text>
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
            <Text style={styles.statusTitle}>Camera access needed</Text>
            <Text style={styles.statusText}>
              Allow camera access to scan food barcodes. {Platform.OS === "web" ? "Use HTTPS or localhost for browser camera access." : ""}
            </Text>
            <PrimaryButton onPress={requestPermission}>Allow Camera</PrimaryButton>
          </View>
        )}

        {hasPermission ? (
          <View pointerEvents="none" style={styles.scanGuide}>
            <View style={styles.scanGuideBox} />
            <Text style={styles.scanGuideText}>Align barcode inside the frame</Text>
          </View>
        ) : null}
      </View>

      <Card style={styles.scanResultCard}>
        <SectionHeader title="Scan Result" actionLabel={lookupLoading ? "Looking up" : scanResult ? "Captured" : "Waiting"} />
        {scanResult ? (
          <View style={styles.scanResultBody}>
            <ListRow
              icon={ScanBarcode}
              title={scanResult.data}
              subtitle={`Barcode type: ${scanResult.type}`}
              value="Ready"
              color={theme.colors.tertiary}
            />
            {lookupLoading ? (
              <View style={styles.lookupLoading}>
                <ActivityIndicator color={theme.colors.tertiary} />
                <Text style={styles.chatMetaText}>Checking Open Food Facts...</Text>
              </View>
            ) : null}
            {product ? (
              <View style={styles.productPanel}>
                <Text style={styles.productName}>{product.name}</Text>
                <Text style={styles.productMeta}>
                  {[product.brand, product.servingLabel, "Open Food Facts"].filter(Boolean).join(" · ")}
                </Text>
                <View style={styles.productMacroGrid}>
                  <NutritionPill label="Calories" value={`${Math.round(product.calories)}`} />
                  <NutritionPill label="Protein" value={`${product.proteinG}g`} />
                  <NutritionPill label="Carbs" value={`${product.carbsG}g`} />
                  <NutritionPill label="Fat" value={`${product.fatG}g`} />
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
                      <Text style={[styles.mealChipSmallText, selectedMeal === mealType && styles.mealChipSmallTextActive]}>{mealType}</Text>
                    </Pressable>
                  ))}
                </View>
                <PrimaryButton disabled={!user || savingFood} onPress={handleSaveScannedFood}>
                  {savingFood ? "Saving..." : user ? "Save to Fuel" : "Sign in to Save"}
                </PrimaryButton>
              </View>
            ) : null}
            {scannerError ? <Text style={styles.scannerStatusText}>{scannerError}</Text> : null}
            <SecondaryButton onPress={resetScanner}>Scan Again</SecondaryButton>
          </View>
        ) : (
          <Text style={styles.statusText}>No barcode captured yet.</Text>
        )}
      </Card>
    </AppScreen>
  );
}

export function NutritionAnalysisScreen() {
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
      setAnalysisError(getErrorMessage(loadError, "Could not load nutrition data."));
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
        <IconButton icon={ChevronLeft} label="Go back" color={theme.colors.primary} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>Nutrition Analysis</Text>
      </View>

      <Card style={styles.chatHeroCard}>
        <View style={styles.heroTop}>
          <View style={[styles.heroIcon, { backgroundColor: theme.colors.secondary }]}>
            <PieChart color={theme.colors.onPrimary} size={28} />
          </View>
          <View style={styles.chatHeroCopy}>
            <Text style={[styles.eyebrow, { color: theme.colors.secondary }]}>Daily Nutrition</Text>
            <Text style={styles.chatTitle}>Your food log, translated.</Text>
            <Text style={styles.chatSubtitle}>Free analysis from meals and scanned foods saved in Fuel.</Text>
          </View>
        </View>
      </Card>

      {!user ? (
        <Card style={styles.statusCard}>
          <ShieldAlert color={theme.colors.secondary} size={22} />
          <View style={styles.statusCopy}>
            <Text style={styles.statusTitle}>Sign in required</Text>
            <Text style={styles.statusText}>Sign in to analyze saved food logs from Fuel.</Text>
          </View>
        </Card>
      ) : null}

      {analysisError ? <Text style={styles.chatErrorText}>{analysisError}</Text> : null}

      <View style={styles.statGrid}>
        <MetricCard icon={Flame} label="Calories" value={`${analysis.calories}`} unit={`/${dailyNutritionTargets.calories}`} color="#f97316" style={styles.statMetricCard} />
        <MetricCard icon={Sparkles} label="Meals" value={`${analysis.loggedMeals}`} unit="logged" color={theme.colors.secondary} style={styles.statMetricCard} />
      </View>

      <Card style={styles.analysisCard}>
        <SectionHeader title="Macro Balance" actionLabel={loading ? "Loading" : "Today"} />
        <View style={styles.analysisMacroGrid}>
          <MacroBar label="Protein" current={analysis.proteinG} goal={dailyNutritionTargets.proteinG} unit="g" />
          <MacroBar label="Carbs" current={analysis.carbsG} goal={dailyNutritionTargets.carbsG} unit="g" color={theme.colors.secondary} />
          <MacroBar label="Fat" current={analysis.fatG} goal={dailyNutritionTargets.fatG} unit="g" color={theme.colors.tertiary} />
        </View>
      </Card>

      <Card style={styles.statusCard}>
        <Sparkles color={theme.colors.secondary} size={22} />
        <View style={styles.statusCopy}>
          <Text style={styles.statusTitle}>FitAI Insight</Text>
          <Text style={styles.statusText}>{analysis.insight}</Text>
        </View>
      </Card>

      <View style={styles.section}>
        <SectionHeader title="Meal Breakdown" actionLabel={`${logs.length} foods`} />
        <Card>
          {analysis.mealBreakdown.map((meal, index) => (
            <View key={meal.mealType}>
              <ListRow
                icon={PieChart}
                title={meal.mealType}
                subtitle={meal.itemCount ? `${meal.itemCount} foods · ${meal.proteinG}g protein` : "No foods logged"}
                value={`${meal.calories} kcal`}
                color={meal.itemCount ? theme.colors.primary : theme.colors.outline}
              />
              {index < analysis.mealBreakdown.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))}
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Recent Food Data" actionLabel={loading ? "Loading" : "Today"} />
        <Card>
          {loading ? (
            <View style={styles.lookupLoading}>
              <ActivityIndicator color={theme.colors.primary} />
              <Text style={styles.chatMetaText}>Loading saved foods...</Text>
            </View>
          ) : logs.length ? (
            logs.slice(0, 5).map((log, index) => (
              <View key={log.id}>
                <ListRow
                  icon={FileText}
                  title={log.foodName}
                  subtitle={`${log.mealType} · ${log.servingLabel ?? "Serving not set"}`}
                  value={`${log.calories} kcal`}
                />
                {index < Math.min(logs.length, 5) - 1 ? <View style={styles.divider} /> : null}
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>No food logs yet today. Add food in Fuel or scan a barcode.</Text>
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
  header: {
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
  heroCard: {
    gap: theme.spacing.lg,
    borderRadius: theme.radii.xl
  },
  chatHeroCard: {
    gap: theme.spacing.md,
    borderRadius: theme.radii.xl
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
    backgroundColor: "#eefaf8"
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
    backgroundColor: theme.colors.errorContainer
  },
  chatErrorText: {
    flex: 1,
    color: theme.colors.onErrorContainer,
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
    backgroundColor: "#eefaf8"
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
    backgroundColor: theme.colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant
  },
  userBubble: {
    backgroundColor: theme.colors.primary
  },
  chatBubbleLabel: {
    color: theme.colors.secondary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  userBubbleLabel: {
    color: theme.colors.onPrimary
  },
  chatBubbleText: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  userBubbleText: {
    color: theme.colors.onPrimary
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
    backgroundColor: theme.colors.surfaceContainerLow,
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
    backgroundColor: theme.colors.primary
  },
  sendButtonMuted: {
    opacity: 0.55
  },
  sendButtonText: {
    color: theme.colors.onPrimary,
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
    backgroundColor: theme.colors.surfaceContainerLowest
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
    backgroundColor: theme.colors.surfaceContainerLowest
  },
  preferenceChipSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: "#eefaf8"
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
    backgroundColor: theme.colors.surfaceContainerLow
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
    backgroundColor: theme.colors.surfaceContainerHighest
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
    backgroundColor: "#fff7fb"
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
    backgroundColor: theme.colors.surfaceContainerLowest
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
    backgroundColor: theme.colors.surfaceContainerLowest
  },
  mealChipSmallActive: {
    borderColor: theme.colors.tertiary,
    backgroundColor: theme.colors.tertiaryFixed
  },
  mealChipSmallText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight
  },
  mealChipSmallTextActive: {
    color: theme.colors.onTertiaryFixed
  },
  mapPreviewCard: {
    gap: theme.spacing.md,
    overflow: "hidden"
  },
  mapCanvas: {
    height: 220,
    overflow: "hidden",
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surfaceContainerLow
  },
  mapRoad: {
    position: "absolute",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceContainerLowest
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
    borderColor: "#d8e2ff",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.secondary
  },
  mapCenterText: {
    color: theme.colors.onSecondary,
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
    borderColor: theme.colors.surfaceContainerLowest,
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
    backgroundColor: theme.colors.secondary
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
    backgroundColor: theme.colors.surfaceContainerLowest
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
    backgroundColor: theme.colors.surfaceContainerLow
  },
  openBadgeActive: {
    backgroundColor: "#eefaf8"
  },
  openBadgeMuted: {
    backgroundColor: theme.colors.surfaceContainerLow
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
    backgroundColor: theme.colors.surfaceContainerLow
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
    backgroundColor: theme.colors.secondaryFixed
  },
  amenityText: {
    color: theme.colors.onSecondaryFixedVariant,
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
    backgroundColor: theme.colors.surfaceContainerLowest,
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
    backgroundColor: theme.colors.surfaceContainerLowest,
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
    backgroundColor: theme.colors.surfaceContainerLow
  },
  saveButtonActive: {
    backgroundColor: theme.colors.primary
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
    backgroundColor: theme.colors.surfaceContainerLow
  },
  reactionButtonActive: {
    backgroundColor: "#fff7fb"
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
    backgroundColor: theme.colors.surfaceContainerLow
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
    backgroundColor: theme.colors.surfaceContainerLowest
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
