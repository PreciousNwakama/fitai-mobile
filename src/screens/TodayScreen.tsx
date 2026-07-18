import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Bell, Bike, Bot, ChevronRight, Dumbbell, Flame, Footprints, MapPin, Settings, Timer, Trees, Utensils } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ImageBackground, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";

import { AnimatedProgressRing } from "../components";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import { handleManualEntry } from "../services/HealthService";
import { loadTodayData, type TodayData } from "../services/TodayService";
import { theme } from "../theme";
import { formatLocalizedNumber } from "../utils/localeFormat";
import { generateLocalizedDailyInsight, getMotivationalQuoteCount, getMotivationalQuoteKey } from "../utils/localizedCopy";

const todayColors = {
  background: "#FCF8FF",
  card: "rgba(255,255,255,0.4)",
  cardBorder: "rgba(255,255,255,0.3)",
  textPrimary: "#1A1A2E",
  textSecondary: "#494454",
  primary: "#6B38D4",
  teal: "#006A61",
  tealDark: "#005049",
  forest: "#2D6A4F",
  forestDark: "#1B4332",
  sky: "#006387",
  ringMint: "#86F2E4",
  ringBlue: "#7BD0FF",
  coral: "#BA1A1A",
  softPurple: "#EFECFF"
};

export function TodayScreen() {
  const { t, i18n } = useTranslation();
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const { profile } = useProfile();
  const scrollY = useSharedValue(0);
  const [today, setToday] = useState<TodayData | undefined>();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingManualSteps, setSavingManualSteps] = useState(false);
  const [manualSteps, setManualSteps] = useState("");
  const [quoteIndex, setQuoteIndex] = useState(0);
  const [error, setError] = useState<string | undefined>();

  const refreshToday = useCallback(async () => {
    setLoading(true);
    setError(undefined);

    try {
      const nextToday = await loadTodayData({
        userId: user?.id,
        email: user?.email,
        profile
      });
      setToday(nextToday);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t("today.loadError", { defaultValue: "Could not load today's dashboard." }));
    } finally {
      setLoading(false);
    }
  }, [profile, user]);

  useFocusEffect(
    useCallback(() => {
      void refreshToday();
      return undefined;
    }, [refreshToday])
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setQuoteIndex((current) => (current + 1) % getMotivationalQuoteCount());
    }, 8000);

    return () => clearInterval(interval);
  }, []);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    }
  });
  const stepProgress = today ? Math.min(today.steps / today.stepGoal, 1) : 0;
  const canSaveManualSteps = Number.parseInt(manualSteps, 10) >= 0 && !savingManualSteps;

  async function handleSaveManualSteps() {
    if (!canSaveManualSteps) {
      return;
    }

    setSavingManualSteps(true);
    setError(undefined);

    try {
      await handleManualEntry(Number.parseInt(manualSteps, 10), user?.id);
      setManualSteps("");
      await refreshToday();
    } catch (manualError) {
      setError(manualError instanceof Error ? manualError.message : t("today.manualStepsError", { defaultValue: "Could not save manual steps." }));
    } finally {
      setSavingManualSteps(false);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await refreshToday();
    } finally {
      setRefreshing(false);
    }
  }

  const remainingSteps = today ? Math.max(today.stepGoal - today.steps, 0) : 0;
  const stats = [
    {
      icon: Flame,
      label: t("today.calories"),
      value: today ? `${today.caloriesBurned}` : "--",
      unit: t("today.kcal"),
      color: "#ffb3b0"
    },
    {
      icon: MapPin,
      label: t("today.distance"),
      value: today ? `${today.distanceKm}` : "--",
      unit: t("today.km"),
      color: "#47d6ff"
    },
    {
      icon: Timer,
      label: t("today.active"),
      value: today ? formatLocalizedNumber(today.activeMinutes, i18n.language) : "--",
      unit: t("today.min"),
      color: todayColors.primary
    }
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <Animated.ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={todayColors.primary} />}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
      >
        {loading && !today ? (
          <View style={styles.loadingPanel}>
            <ActivityIndicator color={todayColors.primary} />
            <Text style={styles.loadingText}>{t("today.loadingDashboard", { defaultValue: "Loading your dashboard..." })}</Text>
          </View>
        ) : null}

        <View style={styles.header}>
          <View style={styles.greetingRow}>
            <View style={styles.avatarOrb}>
              <Text style={styles.avatarText}>{today?.avatarInitial ?? "F"}</Text>
            </View>
            <View style={styles.greetingCopy}>
              <Text style={styles.greeting}>
                {today
                  ? t("today.greeting", { timeOfDay: translateGreeting(t, today.greeting), name: firstName(today.profileName) })
                  : t("today.greeting", { timeOfDay: t("today.morning"), name: "" }).trim()}
              </Text>
              <Text style={styles.date}>{today?.dateLabel ?? t("today.loadingToday", { defaultValue: "Loading today" })}</Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            {loading ? <ActivityIndicator color={todayColors.primary} /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("notifications.title", { defaultValue: "Notifications" })}
              onPress={() => rootNavigation.navigate("Notifications")}
              style={({ pressed }) => [styles.headerAction, pressed && styles.pressed]}
            >
              <Bell color={todayColors.textPrimary} size={14} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("settings.title", { defaultValue: "Settings" })}
              onPress={() => rootNavigation.navigate("Settings")}
              style={({ pressed }) => [styles.headerAction, pressed && styles.pressed]}
            >
              <Settings color={todayColors.textPrimary} size={14} />
            </Pressable>
          </View>
        </View>

        {error ? (
          <GlassPanel style={styles.errorCard}>
            <Text style={styles.errorTitle}>{t("today.syncIssue", { defaultValue: "Dashboard sync issue" })}</Text>
            <Text style={styles.mutedText}>{error}</Text>
          </GlassPanel>
        ) : null}

        <View style={styles.stepCenterpiece}>
          <AnimatedProgressRing
            progress={stepProgress}
            size={280}
            strokeWidth={12}
            gradientColors={[todayColors.ringMint, todayColors.ringBlue]}
            trackColor="#EFECFF"
            valueColor={todayColors.textPrimary}
            labelColor={todayColors.textSecondary}
            value={today ? formatLocalizedNumber(today.steps, i18n.language) : "--"}
            label={today ? t("today.steps", { goal: formatLocalizedNumber(today.stepGoal, i18n.language) }) : t("today.stepsUnit", { defaultValue: "steps" })}
          />
          <View style={styles.stepBadge}>
            <Footprints color={todayColors.teal} size={17} />
            <Text style={styles.stepBadgeText}>{t("today.goalPercent", { percent: Math.round(stepProgress * 100) })}</Text>
          </View>
        </View>

        <View style={styles.statsGrid}>
          {stats.map((stat) => (
            <GlassPanel key={stat.label} style={[styles.statCard, stat.label === t("today.calories") && styles.caloriesStatCard]}>
              <View style={styles.statLabelRow}>
                <stat.icon color={stat.color} size={20} />
                <Text style={styles.statLabel}>{stat.label}</Text>
              </View>
              <Text style={styles.statValue}>
                {stat.value} <Text style={styles.statUnit}>{stat.unit}</Text>
              </Text>
            </GlassPanel>
          ))}
        </View>

        <GlassPanel style={styles.netEnergyCard}>
          <View style={styles.netHeader}>
            <Text style={styles.sectionTitle}>{t("today.netEnergy")}</Text>
            <View style={[styles.netBadge, getNetEnergyBadgeStyle(today?.netEnergyStatus)]}>
              <Text style={[styles.netBadgeText, { color: getNetEnergyTextColor(today?.netEnergyStatus) }]}>
                {today ? getNetEnergyLabel(t, today.netEnergyStatus, Math.abs(today.netEnergy)) : t("common.syncing", { defaultValue: "Syncing" })}
              </Text>
            </View>
          </View>

          <View style={styles.energyBars}>
            <EnergyBar label={t("today.consumed")} unit={t("today.kcal")} value={today?.caloriesConsumed ?? 0} max={Math.max(today?.caloriesConsumed ?? 1, today?.caloriesBurned ?? 1)} colors={["#6C3CE1", "#CEBDFF"]} />
            <EnergyBar label={t("today.burned")} unit={t("today.kcal")} value={today?.caloriesBurned ?? 0} max={Math.max(today?.caloriesConsumed ?? 1, today?.caloriesBurned ?? 1)} colors={["#7BD0FF", "#006387"]} />
          </View>
        </GlassPanel>

        <View style={styles.actionStack}>
          <DashboardAction
            colors={[todayColors.teal, todayColors.tealDark]}
            icon={Utensils}
            title={t("today.logFood")}
            subtitle={t("today.logFoodSub")}
            onPress={() => rootNavigation.navigate("Main", { screen: "Fuel" })}
          />
          <DashboardAction
            colors={[todayColors.forest, todayColors.forestDark]}
            icon={Dumbbell}
            title={t("today.startWorkout")}
            subtitle={t("today.startWorkoutSub")}
            onPress={() => rootNavigation.navigate("Main", { screen: "Move" })}
          />
        </View>

        <GlassPanel style={styles.aiCard}>
          <View style={styles.aiIcon}>
            <Bot color="#ffffff" size={22} />
          </View>
          <View style={styles.aiCopy}>
            <Text style={styles.sectionTitle}>{t("today.aiDailyInsight", { defaultValue: "AI Daily Insight" })}</Text>
            <Text style={styles.mutedText}>{generateLocalizedDailyInsight(t, today)}</Text>
          </View>
        </GlassPanel>

        <GlassPanel style={styles.trailCard}>
          <ImageBackground
            source={{ uri: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=80" }}
            resizeMode="cover"
            style={styles.trailImage}
            imageStyle={styles.trailImageRadius}
          >
            <LinearGradient colors={["rgba(26,26,46,0.08)", "rgba(26,26,46,0.54)"]} style={styles.trailOverlay}>
              <View style={styles.trailIcon}>
                <Trees color="#FFFFFF" size={22} />
              </View>
              <View style={styles.trailCopy}>
                <Text style={styles.trailTitle}>{t("today.dailyMovement", { defaultValue: "Daily movement" })}</Text>
                <Text style={styles.trailText}>
                  {today
                    ? t("today.stepsRemaining", {
                        steps: formatLocalizedNumber(remainingSteps, i18n.language),
                        defaultValue: "{{steps}} steps remaining for today's goal."
                      })
                    : t("today.loadingMovement", { defaultValue: "Loading your movement summary." })}
                </Text>
              </View>
            </LinearGradient>
          </ImageBackground>
        </GlassPanel>

        <GlassPanel style={styles.manualCard}>
          <View style={styles.manualCopy}>
            <Text style={styles.overline}>{t("today.manualFallback", { defaultValue: "Manual fallback" })}</Text>
            <Text style={styles.sectionTitle}>{t("today.enterStepsManually", { defaultValue: "Enter steps manually" })}</Text>
            <Text style={styles.mutedText}>
              {t("today.manualFallbackDescription", {
                steps: formatLocalizedNumber(remainingSteps, i18n.language),
                defaultValue: "{{steps}} steps remaining. Use manual entry when HealthKit or Health Connect is unavailable."
              })}
            </Text>
          </View>
          <View style={styles.manualRow}>
            <View style={styles.manualInputShell}>
              <TextInput
                keyboardType="number-pad"
                placeholder={t("today.stepsUnit", { defaultValue: "Steps" })}
                placeholderTextColor="rgba(73,68,84,0.5)"
                value={manualSteps}
                onChangeText={(value) => setManualSteps(value.replace(/[^0-9]/g, ""))}
                style={styles.manualInput}
              />
            </View>
            <Pressable accessibilityRole="button" disabled={!canSaveManualSteps} onPress={handleSaveManualSteps} style={[styles.saveManualButton, !canSaveManualSteps && styles.disabled]}>
              <Text style={styles.saveManualText}>{savingManualSteps ? t("common.saving", { defaultValue: "Saving" }) : t("common.save")}</Text>
            </Pressable>
          </View>
        </GlassPanel>

        <GlassPanel style={styles.inputsCard}>
          <View style={styles.inputsHeader}>
            <Text style={styles.sectionTitle}>{t("today.todaysInputs", { defaultValue: "Today's Inputs" })}</Text>
            <Text style={styles.overline}>{today ? t("today.workoutCount", { count: today.workouts.length, defaultValue: "{{count}} workouts" }) : t("common.syncing", { defaultValue: "Syncing" })}</Text>
          </View>
          <View style={styles.inputRow}>
            <InputStat icon={<Utensils color={todayColors.primary} size={18} />} label={t("today.foodLogs", { defaultValue: "Food logs" })} value={`${today?.foodLogs.length ?? 0}`} />
            <InputStat icon={<Bike color="#ffb3b0" size={18} />} label={t("progress.workouts")} value={`${today?.workouts.length ?? 0}`} />
            <InputStat icon={<Dumbbell color="#47d6ff" size={18} />} label={t("fuel.protein")} value={`${today?.macros.protein.current ?? 0}g`} />
          </View>
        </GlassPanel>

        <View style={styles.quote}>
          <Text style={styles.quoteText}>{t(getMotivationalQuoteKey(quoteIndex))}</Text>
          <Text style={styles.quoteMeta}>{t("today.motivation", { defaultValue: "Motivation for Today" })}</Text>
        </View>
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

function GlassPanel({ children, style }: { children: React.ReactNode; style?: object }) {
  return (
    <View style={[styles.glassPanel, style]}>
      <BlurView pointerEvents="none" intensity={26} tint="light" style={StyleSheet.absoluteFill} />
      {children}
    </View>
  );
}

function DashboardAction({
  colors,
  icon: Icon,
  title,
  subtitle,
  onPress
}: {
  colors: readonly [string, string];
  icon: typeof Utensils;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
      <LinearGradient colors={[...colors]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.actionIcon}>
        <Icon color="#ffffff" size={28} />
      </View>
      <View style={styles.actionCopy}>
        <Text style={styles.actionTitle}>{title}</Text>
        <Text style={styles.actionSubtitle}>{subtitle}</Text>
      </View>
      <ChevronRight color="#ffffff" size={24} />
    </Pressable>
  );
}

function EnergyBar({ label, value, max, colors, unit }: { label: string; value: number; max: number; colors: readonly [string, string]; unit: string }) {
  const progress = Math.min(value / Math.max(max, 1), 1);

  return (
    <View style={styles.energyBarBlock}>
      <View style={styles.energyBarHeader}>
        <Text style={styles.energyLabel}>{label}</Text>
        <Text style={styles.energyValue}>{formatLocalizedNumber(value)} {unit}</Text>
      </View>
      <View style={styles.energyTrack}>
        <View style={[styles.energyFill, { width: `${progress * 100}%` }]}>
          <LinearGradient colors={[...colors]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        </View>
      </View>
    </View>
  );
}

function InputStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <View style={styles.inputStat}>
      {icon}
      <Text style={styles.inputLabel}>{label}</Text>
      <Text style={styles.inputValue}>{value}</Text>
    </View>
  );
}

function firstName(name: string) {
  return name.split(" ")[0] || name;
}

function getNetEnergyLabel(t: ReturnType<typeof useTranslation>["t"], status: TodayData["netEnergyStatus"], kcal: number) {
  if (status === "deficit") {
    return t("today.deficit", { kcal });
  }
  if (status === "surplus") {
    return t("today.surplus", { kcal });
  }
  return t("today.balanced");
}

function translateGreeting(t: ReturnType<typeof useTranslation>["t"], greeting: string) {
  const normalized = greeting.toLowerCase();
  if (normalized.includes("afternoon")) {
    return t("today.afternoon");
  }
  if (normalized.includes("evening")) {
    return t("today.evening");
  }
  return t("today.morning");
}

function getNetEnergyBadgeStyle(status?: TodayData["netEnergyStatus"]) {
  if (status === "deficit") {
    return {
      backgroundColor: "rgba(0,99,135,0.12)",
      borderColor: "rgba(0,99,135,0.24)"
    };
  }
  if (status === "surplus") {
    return {
      backgroundColor: "rgba(186,26,26,0.1)",
      borderColor: "rgba(186,26,26,0.22)"
    };
  }
  return {
    backgroundColor: "rgba(0,106,97,0.1)",
    borderColor: "rgba(0,106,97,0.22)"
  };
}

function getNetEnergyTextColor(status?: TodayData["netEnergyStatus"]) {
  if (status === "deficit") {
    return todayColors.sky;
  }
  if (status === "surplus") {
    return todayColors.coral;
  }
  if (status === "balanced") {
    return todayColors.teal;
  }
  return todayColors.primary;
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: todayColors.background
  },
  scrollContent: {
    gap: theme.spacing.lg,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 128
  },
  header: {
    minHeight: 66,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  loadingPanel: {
    minHeight: 112,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: todayColors.cardBorder,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.62)"
  },
  loadingText: {
    color: todayColors.textSecondary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  greetingRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  avatarOrb: {
    width: 50,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 2,
    borderColor: "#E9DDFF",
    backgroundColor: "#EFECFF",
    shadowColor: todayColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 3
  },
  avatarText: {
    color: todayColors.primary,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  greetingCopy: {
    flex: 1,
    minWidth: 0
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  greeting: {
    color: todayColors.textPrimary,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  date: {
    color: todayColors.textSecondary,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  headerAction: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
    backgroundColor: "rgba(255,255,255,0.58)",
    shadowColor: "rgba(26,26,46,0.12)",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 2
  },
  glassPanel: {
    overflow: "hidden",
    padding: theme.spacing.md,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: todayColors.cardBorder,
    backgroundColor: todayColors.card,
    shadowColor: "rgba(26,26,46,0.16)",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 4
  },
  errorCard: {
    gap: theme.spacing.xs,
    borderColor: "rgba(186,26,26,0.18)",
    backgroundColor: "rgba(255,218,214,0.72)"
  },
  errorTitle: {
    color: todayColors.coral,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  stepCenterpiece: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14
  },
  stepBadge: {
    marginTop: theme.spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "rgba(0,106,97,0.12)",
    backgroundColor: "rgba(134,242,228,0.3)"
  },
  stepBadgeText: {
    color: todayColors.teal,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  statsGrid: {
    flexDirection: "row",
    gap: theme.spacing.sm
  },
  statCard: {
    flex: 1,
    minHeight: 116,
    gap: theme.spacing.sm,
    padding: theme.spacing.sm
  },
  caloriesStatCard: {
    borderColor: "rgba(0,106,97,0.14)",
    backgroundColor: "rgba(134,242,228,0.16)",
    shadowColor: todayColors.teal,
    shadowOpacity: 0.12
  },
  statLabelRow: {
    gap: theme.spacing.xs
  },
  statLabel: {
    color: todayColors.textSecondary,
    fontSize: theme.typography.labelCapsSm.fontSize,
    lineHeight: theme.typography.labelCapsSm.lineHeight,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  statValue: {
    color: todayColors.textPrimary,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  statUnit: {
    color: "rgba(73,68,84,0.64)",
    fontSize: theme.typography.labelCapsSm.fontSize,
    lineHeight: theme.typography.labelCapsSm.lineHeight,
    fontWeight: "700"
  },
  netEnergyCard: {
    gap: theme.spacing.lg,
    backgroundColor: "rgba(255,255,255,0.56)"
  },
  netHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  sectionTitle: {
    color: todayColors.textPrimary,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  netBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderWidth: 1,
    borderRadius: theme.radii.full
  },
  netBadgeText: {
    color: todayColors.textPrimary,
    fontSize: theme.typography.labelCapsSm.fontSize,
    lineHeight: theme.typography.labelCapsSm.lineHeight,
    fontWeight: "900"
  },
  energyBars: {
    gap: theme.spacing.md
  },
  energyBarBlock: {
    gap: theme.spacing.xs
  },
  energyBarHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  energyLabel: {
    color: todayColors.textSecondary,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  energyValue: {
    color: todayColors.textPrimary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  energyTrack: {
    overflow: "hidden",
    height: 8,
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(107,56,212,0.1)"
  },
  energyFill: {
    height: "100%",
    borderRadius: theme.radii.full
  },
  actionStack: {
    gap: theme.spacing.md
  },
  actionButton: {
    overflow: "hidden",
    minHeight: 88,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: 24,
    shadowColor: todayColors.forest,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.26,
    shadowRadius: 18,
    elevation: 7
  },
  actionIcon: {
    width: 50,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.lg,
    backgroundColor: "rgba(255,255,255,0.2)"
  },
  actionCopy: {
    flex: 1,
    minWidth: 0
  },
  actionTitle: {
    color: "#ffffff",
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  actionSubtitle: {
    color: "rgba(255,255,255,0.82)",
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  aiCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: theme.spacing.md,
    borderLeftWidth: 4,
    borderLeftColor: todayColors.sky,
    borderColor: "rgba(0,99,135,0.12)",
    backgroundColor: "rgba(255,255,255,0.58)"
  },
  aiIcon: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: todayColors.primary
  },
  aiCopy: {
    flex: 1,
    minWidth: 0,
    gap: theme.spacing.xs
  },
  mutedText: {
    color: todayColors.textSecondary,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  trailCard: {
    padding: 0,
    minHeight: 164
  },
  trailImage: {
    minHeight: 164,
    justifyContent: "flex-end"
  },
  trailImageRadius: {
    borderRadius: 24
  },
  trailOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    gap: theme.spacing.sm,
    padding: theme.spacing.md
  },
  trailIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(0,106,97,0.78)"
  },
  trailCopy: {
    gap: 3
  },
  trailTitle: {
    color: "#FFFFFF",
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  trailText: {
    color: "rgba(255,255,255,0.84)",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "700",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  manualCard: {
    gap: theme.spacing.md
  },
  manualCopy: {
    gap: theme.spacing.xs
  },
  overline: {
    color: todayColors.primary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  manualRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  manualInputShell: {
    flex: 1,
    minWidth: 0,
    maxWidth: 260,
    height: 44,
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.58)"
  },
  manualInput: {
    height: "100%",
    paddingHorizontal: theme.spacing.md,
    color: todayColors.textPrimary,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  saveManualButton: {
    minWidth: 76,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.16)",
    backgroundColor: todayColors.primary
  },
  saveManualText: {
    color: "#ffffff",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900"
  },
  disabled: {
    opacity: 0.45
  },
  inputsCard: {
    gap: theme.spacing.md
  },
  inputsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  inputRow: {
    flexDirection: "row",
    gap: theme.spacing.sm
  },
  inputStat: {
    flex: 1,
    gap: theme.spacing.xs,
    padding: theme.spacing.sm,
    borderRadius: theme.radii.md,
    backgroundColor: "rgba(255,255,255,0.52)"
  },
  inputLabel: {
    color: todayColors.textSecondary,
    fontSize: theme.typography.labelSm.fontSize,
    lineHeight: theme.typography.labelSm.lineHeight
  },
  inputValue: {
    color: todayColors.textPrimary,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  quote: {
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.lg,
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.05)"
  },
  quoteText: {
    color: todayColors.textSecondary,
    fontSize: theme.typography.bodyMd.fontSize,
    fontStyle: "italic",
    lineHeight: theme.typography.bodyMd.lineHeight,
    textAlign: "center"
  },
  quoteMeta: {
    color: todayColors.primary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    letterSpacing: 0.8,
    textTransform: "uppercase"
  },
  pressed: {
    transform: [{ scale: 0.98 }]
  }
});
