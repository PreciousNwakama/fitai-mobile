import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Bell, Bike, Bot, ChevronRight, Dumbbell, Flame, Footprints, MapPin, Settings, Timer, Utensils } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { FadeInUp, useAnimatedProps, useAnimatedScrollHandler, useSharedValue, withSpring } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from "react-native-svg";
import { useTranslation } from "react-i18next";

import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import { handleManualEntry } from "../services/HealthService";
import { loadTodayData, type TodayData } from "../services/TodayService";
import { theme } from "../theme";
import { lightTheme } from "../theme/lightTheme";
import { formatLocalizedNumber } from "../utils/localeFormat";
import { generateLocalizedDailyInsight, getMotivationalQuoteCount, getMotivationalQuoteKey } from "../utils/localizedCopy";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const todayColors = {
  background: "#FCF8FF",
  card: "rgba(255,255,255,0.4)",
  cardBorder: "rgba(255,255,255,0.3)",
  textPrimary: "#1A1A2E",
  textSecondary: "#494454",
  textMuted: "rgba(26,26,46,0.38)",
  primary: "#6B38D4",
  primaryDark: "#5516BE",
  secondary: "#006A61",
  tertiary: "#006387",
  ringStart: "#86F2E4",
  ringEnd: "#7BD0FF",
  coral: "#EA7A66"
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
      color: todayColors.coral
    },
    {
      icon: MapPin,
      label: t("today.distance"),
      value: today ? `${today.distanceKm}` : "--",
      unit: t("today.km"),
      color: todayColors.tertiary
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
      <View pointerEvents="none" style={styles.backgroundWash}>
        <View style={[styles.backgroundGlow, styles.backgroundGlowPurple]} />
        <View style={[styles.backgroundGlow, styles.backgroundGlowTeal]} />
      </View>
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
              <Bell color={todayColors.textPrimary} size={15} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("settings.title", { defaultValue: "Settings" })}
              onPress={() => rootNavigation.navigate("Settings")}
              style={({ pressed }) => [styles.headerAction, pressed && styles.pressed]}
            >
              <Settings color={todayColors.textPrimary} size={15} />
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
          <PremiumStepRing
            progress={stepProgress}
            size={280}
            strokeWidth={12}
            gradientColors={[todayColors.ringStart, todayColors.ringEnd]}
            value={today ? formatLocalizedNumber(today.steps, i18n.language) : "--"}
            label={today ? t("today.steps", { goal: formatLocalizedNumber(today.stepGoal, i18n.language) }) : t("today.stepsUnit", { defaultValue: "steps" })}
          />
          <View style={styles.stepBadge}>
            <Footprints color={todayColors.secondary} size={17} />
            <Text style={styles.stepBadgeText}>{t("today.goalPercent", { percent: Math.round(stepProgress * 100) })}</Text>
          </View>
        </View>

        <View style={styles.statsGrid}>
          {stats.map((stat, index) => (
            <GlassPanel key={stat.label} style={[styles.statCard, stat.label === t("today.calories") && styles.caloriesStatCard]}>
              <Animated.View entering={FadeInUp.delay(index * 80).springify()} style={styles.statCardInner}>
                <View style={styles.statLabelRow}>
                  <stat.icon color={stat.color} size={20} />
                  <Text style={styles.statLabel}>{stat.label}</Text>
                </View>
                <Text style={styles.statValue}>
                  {stat.value} <Text style={styles.statUnit}>{stat.unit}</Text>
                </Text>
              </Animated.View>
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
            <EnergyBar label={t("today.consumed")} unit={t("today.kcal")} value={today?.caloriesConsumed ?? 0} max={Math.max(today?.caloriesConsumed ?? 1, today?.caloriesBurned ?? 1)} colors={[todayColors.primary, "#A78BFA"]} />
            <EnergyBar label={t("today.burned")} unit={t("today.kcal")} value={today?.caloriesBurned ?? 0} max={Math.max(today?.caloriesConsumed ?? 1, today?.caloriesBurned ?? 1)} colors={[todayColors.tertiary, "#38BDF8"]} />
          </View>
          <MiniEnergyChart
            consumed={today?.caloriesConsumed ?? 0}
            burned={today?.caloriesBurned ?? 0}
          />
        </GlassPanel>

        <View style={styles.actionStack}>
          <DashboardAction
            colors={[todayColors.secondary, "#008777"]}
            icon={Utensils}
            title={t("today.logFood")}
            subtitle={t("today.logFoodSub")}
            onPress={() => rootNavigation.navigate("Main", { screen: "Fuel" })}
          />
          <DashboardAction
            colors={[todayColors.primaryDark, todayColors.primary]}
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
                placeholderTextColor={todayColors.textMuted}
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
            <InputStat icon={<Bike color={todayColors.coral} size={18} />} label={t("progress.workouts")} value={`${today?.workouts.length ?? 0}`} />
            <InputStat icon={<Dumbbell color={todayColors.tertiary} size={18} />} label={t("fuel.protein")} value={`${today?.macros.protein.current ?? 0}g`} />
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

function PremiumStepRing({
  progress,
  value,
  label,
  size,
  strokeWidth,
  gradientColors
}: {
  progress: number;
  value: string;
  label: string;
  size: number;
  strokeWidth: number;
  gradientColors: readonly [string, string];
}) {
  const animatedProgress = useSharedValue(0);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    animatedProgress.value = withSpring(Math.min(Math.max(progress, 0), 1), {
      damping: 18,
      stiffness: 92,
      mass: 0.9
    });
  }, [animatedProgress, progress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - animatedProgress.value)
  }));

  return (
    <View style={[styles.ringShell, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Defs>
          <SvgLinearGradient id="todayLightRing" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={gradientColors[0]} />
            <Stop offset="1" stopColor={gradientColors[1]} />
          </SvgLinearGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="rgba(73,68,84,0.12)"
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="url(#todayLightRing)"
          strokeWidth={strokeWidth}
          fill="transparent"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={animatedProps}
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={styles.ringInner}>
        <Text style={styles.ringValue}>{value}</Text>
        <Text style={styles.ringLabel}>{label}</Text>
      </View>
    </View>
  );
}

function GlassPanel({ children, style }: { children: React.ReactNode; style?: object }) {
  return (
    <BlurView intensity={22} tint="light" style={[styles.glassPanel, style]}>
      {children}
    </BlurView>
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

function MiniEnergyChart({ consumed, burned }: { consumed: number; burned: number }) {
  const { t } = useTranslation();
  const largestValue = Math.max(consumed, burned, 1);
  const balance = consumed - burned;
  const markerPercent = Math.min(Math.max(((balance + largestValue) / (largestValue * 2)) * 100, 8), 92);

  return (
    <View style={styles.energyMeterCard}>
      <View style={styles.energyMeterHeader}>
        <View>
          <Text style={styles.energyMeterLabel}>{t("today.consumed", { defaultValue: "Consumed" })}</Text>
          <Text style={styles.energyMeterValue}>{formatLocalizedNumber(consumed)} kcal</Text>
        </View>
        <View style={styles.energyMeterDivider} />
        <View style={styles.energyMeterRight}>
          <Text style={styles.energyMeterLabel}>{t("today.burned", { defaultValue: "Burned" })}</Text>
          <Text style={styles.energyMeterValue}>{formatLocalizedNumber(burned)} kcal</Text>
        </View>
      </View>

      <View style={styles.energyMeterTrack}>
        <LinearGradient colors={["rgba(0,99,135,0.75)", "rgba(134,242,228,0.45)", "rgba(107,56,212,0.72)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        <View style={styles.energyMeterCenterLine} />
        <View style={[styles.energyMeterMarker, { left: `${markerPercent}%` }]} />
      </View>

      <View style={styles.energyMeterLegend}>
        <Text style={styles.energyMeterLegendText}>{t("today.deficitShort", { defaultValue: "Deficit" })}</Text>
        <Text style={styles.energyMeterLegendText}>{t("today.balanced", { defaultValue: "Balanced" })}</Text>
        <Text style={styles.energyMeterLegendText}>{t("today.surplusShort", { defaultValue: "Surplus" })}</Text>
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
      backgroundColor: "rgba(107,56,212,0.1)",
      borderColor: "rgba(107,56,212,0.18)"
    };
  }
  if (status === "surplus") {
    return {
      backgroundColor: "rgba(234,122,102,0.12)",
      borderColor: "rgba(234,122,102,0.22)"
    };
  }
  return {
    backgroundColor: "rgba(134,242,228,0.18)",
    borderColor: "rgba(0,106,97,0.16)"
  };
}

function getNetEnergyTextColor(status?: TodayData["netEnergyStatus"]) {
  if (status === "deficit") {
    return todayColors.primary;
  }
  if (status === "surplus") {
    return "#9F4E3E";
  }
  if (status === "balanced") {
    return todayColors.secondary;
  }
  return todayColors.primary;
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: todayColors.background
  },
  backgroundWash: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden",
    backgroundColor: todayColors.background
  },
  backgroundGlow: {
    position: "absolute",
    width: 260,
    height: 260,
    borderRadius: 999
  },
  backgroundGlowPurple: {
    top: -88,
    left: -72,
    backgroundColor: "rgba(107,56,212,0.12)"
  },
  backgroundGlowTeal: {
    top: 24,
    right: -110,
    backgroundColor: "rgba(134,242,228,0.28)"
  },
  scrollContent: {
    gap: theme.spacing.lg,
    paddingHorizontal: theme.spacing.containerPadding,
    paddingTop: theme.spacing.md,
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
    borderRadius: lightTheme.borderRadius.xl,
    backgroundColor: todayColors.card,
    shadowColor: "rgba(0,0,0,0.08)",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 18,
    elevation: 2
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
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.18)",
    backgroundColor: "rgba(107,56,212,0.1)"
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
    borderWidth: 1,
    borderColor: todayColors.cardBorder,
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(255,255,255,0.72)"
  },
  glassPanel: {
    overflow: "hidden",
    padding: theme.spacing.md,
    borderRadius: lightTheme.borderRadius.xl,
    borderWidth: 1,
    borderColor: todayColors.cardBorder,
    backgroundColor: todayColors.card,
    shadowColor: "rgba(0,0,0,0.08)",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 2
  },
  errorCard: {
    gap: theme.spacing.xs,
    borderColor: "rgba(248,113,113,0.3)",
    backgroundColor: "rgba(248,113,113,0.08)"
  },
  errorTitle: {
    color: "#A33A3A",
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  stepCenterpiece: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: theme.spacing.lg
  },
  ringShell: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    shadowColor: "rgba(26,26,46,0.28)",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.12,
    shadowRadius: 34,
    elevation: 5
  },
  ringInner: {
    position: "absolute",
    width: 205,
    height: 205,
    alignItems: "center",
    justifyContent: "center",
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.06)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.78)"
  },
  ringValue: {
    color: todayColors.textPrimary,
    fontSize: 42,
    fontWeight: "900",
    letterSpacing: -1,
    lineHeight: 48
  },
  ringLabel: {
    marginTop: theme.spacing.sm,
    color: todayColors.textSecondary,
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 17,
    textAlign: "center",
    textTransform: "uppercase"
  },
  stepBadge: {
    marginTop: theme.spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderWidth: 1,
    borderColor: "rgba(0,106,97,0.12)",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(0,106,97,0.08)"
  },
  stepBadgeText: {
    color: todayColors.secondary,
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
  statCardInner: {
    flex: 1,
    justifyContent: "space-between"
  },
  caloriesStatCard: {
    borderColor: "rgba(234,122,102,0.14)",
    backgroundColor: "rgba(234,122,102,0.06)",
    shadowColor: "rgba(234,122,102,0.28)",
    shadowOpacity: 0.08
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
    color: todayColors.textSecondary,
    fontSize: theme.typography.labelCapsSm.fontSize,
    lineHeight: theme.typography.labelCapsSm.lineHeight,
    fontWeight: "700"
  },
  netEnergyCard: {
    gap: theme.spacing.lg,
    backgroundColor: todayColors.card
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
    backgroundColor: "rgba(73,68,84,0.12)"
  },
  energyFill: {
    height: "100%",
    borderRadius: theme.radii.full
  },
  energyMeterCard: {
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.06)",
    borderRadius: theme.radii.lg,
    backgroundColor: "rgba(255,255,255,0.42)"
  },
  energyMeterHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  energyMeterRight: {
    alignItems: "flex-end"
  },
  energyMeterDivider: {
    width: 1,
    height: 28,
    backgroundColor: "rgba(26,26,46,0.08)"
  },
  energyMeterLabel: {
    color: todayColors.textMuted,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: 13,
    textTransform: "uppercase"
  },
  energyMeterValue: {
    marginTop: 2,
    color: todayColors.textPrimary,
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 18
  },
  energyMeterTrack: {
    height: 12,
    overflow: "visible",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(73,68,84,0.1)"
  },
  energyMeterCenterLine: {
    position: "absolute",
    top: -4,
    bottom: -4,
    left: "50%",
    width: 1,
    backgroundColor: "rgba(26,26,46,0.18)"
  },
  energyMeterMarker: {
    position: "absolute",
    top: -5,
    width: 22,
    height: 22,
    marginLeft: -11,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    borderRadius: theme.radii.full,
    backgroundColor: todayColors.primary,
    shadowColor: todayColors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 3
  },
  energyMeterLegend: {
    flexDirection: "row",
    justifyContent: "space-between"
  },
  energyMeterLegendText: {
    color: todayColors.textMuted,
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 13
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
    borderRadius: lightTheme.borderRadius.xl,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 18,
    elevation: 5
  },
  actionIcon: {
    width: 50,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.lg,
    backgroundColor: "rgba(255,255,255,0.22)"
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
    color: "rgba(255,255,255,0.84)",
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  aiCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: theme.spacing.md,
    borderColor: "rgba(107,56,212,0.1)",
    backgroundColor: "rgba(107,56,212,0.06)"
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
    maxWidth: 240,
    height: 44,
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.64)"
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
    borderWidth: 1,
    borderColor: todayColors.cardBorder,
    borderRadius: theme.radii.md,
    backgroundColor: "rgba(255,255,255,0.62)"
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
    borderTopColor: "rgba(26,26,46,0.08)"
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
