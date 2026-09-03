import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Bell, Bike, Bot, ChevronRight, Dumbbell, Flame, Footprints, MapPin, Timer, TrendingUp, Utensils } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Animated as RNAnimated, AppState, Easing, Pressable, RefreshControl, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import Animated, { FadeInUp, useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from "react-native-svg";
import { useTranslation } from "react-i18next";

import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import { handleManualEntry, isConnected as isStepCounterConnected, isHealthAvailable, requestPermissions as requestStepPermissions } from "../services/HealthService";
import { loadTodayData, type TodayData } from "../services/TodayService";
import { theme } from "../theme";
import { lightTheme } from "../theme/lightTheme";
import { formatLocalizedNumber } from "../utils/localeFormat";
import { generateLocalizedDailyInsight, getMotivationalQuoteCount, getMotivationalQuoteKey } from "../utils/localizedCopy";

const AnimatedCircle = RNAnimated.createAnimatedComponent(Circle);

const todayColors = {
  background: "#F5F0EB",
  card: "rgba(255,255,255,0.4)",
  cardBorder: "rgba(255,255,255,0.3)",
  textPrimary: "#1A1A2E",
  textSecondary: "#494454",
  textMuted: "rgba(26,26,46,0.38)",
  primary: "#6B38D4",
  secondary: "#006A61",
  tertiary: "#006387",
  ringStart: "#4338CA",
  ringEnd: "#7C3AED",
  coral: "#EA7A66"
};

type TodayInfoTerm = "netEnergy" | "consumed" | "burned" | "balanceStatus" | "balanceMeter";
type TodayInfoAnchor = { x: number; y: number; width: number; height: number };
type ActiveTodayInfo = { term: TodayInfoTerm; anchor: TodayInfoAnchor };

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
  const [activeInfo, setActiveInfo] = useState<ActiveTodayInfo | undefined>();
  const [stepSetup, setStepSetup] = useState({ available: false, connected: false, message: "" });

  const refreshToday = useCallback(async (options: { silent?: boolean } = {}) => {
    if (!options.silent) {
      setLoading(true);
    }
    setError(undefined);

    try {
      const nextToday = await loadTodayData({
        userId: user?.id,
        email: user?.email,
        fullName: typeof user?.user_metadata?.full_name === "string" ? user.user_metadata.full_name : undefined,
        profile
      });
      setToday(nextToday);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t("today.loadError", { defaultValue: "Could not load today's dashboard." }));
    } finally {
      if (!options.silent) {
        setLoading(false);
      }
    }
  }, [profile, user]);

  useFocusEffect(
    useCallback(() => {
      void refreshToday();
      void refreshStepSetup();
      const interval = setInterval(() => {
        void refreshToday({ silent: true });
      }, 15000);

      return () => clearInterval(interval);
    }, [refreshToday])
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void refreshToday({ silent: true });
      }
    });

    return () => subscription.remove();
  }, [refreshToday]);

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
      await refreshStepSetup();
      await refreshToday();
    } finally {
      setRefreshing(false);
    }
  }

  async function refreshStepSetup() {
    const [availability, connected] = await Promise.all([
      isHealthAvailable(),
      isStepCounterConnected()
    ]);
    setStepSetup({
      available: availability.available,
      connected,
      message: connected ? t("today.stepCounterConnected", { defaultValue: "Phone step counter is connected." }) : availability.message
    });
  }

  async function handleEnableStepCounter() {
    setError(undefined);
    const permission = await requestStepPermissions();
    setStepSetup({
      available: permission.source !== "manual",
      connected: permission.granted,
      message: permission.message
    });
    await refreshToday();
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
      <Animated.ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={todayColors.primary} />}
        onScroll={scrollHandler}
        onScrollBeginDrag={() => setActiveInfo(undefined)}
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
              <Text style={styles.greeting} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
                {today
                  ? t("today.greeting", { timeOfDay: translateGreeting(t, today.greeting), name: firstName(today.profileName) })
                  : t("today.greeting", { timeOfDay: t("today.morning"), name: "" }).trim()}
              </Text>
              <Text style={styles.date}>{today?.dateLabel ?? t("today.loadingToday", { defaultValue: "Loading today" })}</Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("notifications.title", { defaultValue: "Notifications" })}
              onPress={() => rootNavigation.navigate("Notifications")}
              style={({ pressed }) => [styles.headerAction, pressed && styles.pressed]}
            >
              <Bell color={todayColors.textPrimary} size={18} strokeWidth={2.4} />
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
            size={232}
            strokeWidth={10}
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

        <GlassPanel style={styles.stepSetupCard}>
          <View style={styles.stepSetupCopy}>
            <Text style={styles.overline}>{t("today.stepSetup", { defaultValue: "Step setup" })}</Text>
            <Text style={styles.stepSetupTitle}>{t("today.phoneStepCounter", { defaultValue: "Phone step counter" })}</Text>
            <Text style={styles.stepSetupText}>{stepSetup.message || t("today.stepSetupHint", { defaultValue: "Enable phone steps for real-time movement sync." })}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={stepSetup.connected}
            onPress={() => void handleEnableStepCounter()}
            style={({ pressed }) => [styles.stepSetupButton, stepSetup.connected && styles.stepSetupButtonConnected, pressed && styles.pressed]}
          >
            <Text style={[styles.stepSetupButtonText, stepSetup.connected && styles.stepSetupButtonTextConnected]}>
              {stepSetup.connected
                ? t("common.connected", { defaultValue: "Connected" })
                : t("today.enableSteps", { defaultValue: "Enable" })}
            </Text>
          </Pressable>
        </GlassPanel>

        <GlassPanel style={styles.netEnergyCard}>
          <View style={styles.netHeader}>
            <View style={styles.termTitleRow}>
              <Text style={styles.sectionTitle}>{t("today.netEnergy")}</Text>
              <InfoButton label={t("today.netEnergy")} onPress={(anchor) => setActiveInfo({ term: "netEnergy", anchor })} />
            </View>
            <View style={styles.netBadgeRow}>
              <View style={[styles.netBadge, getNetEnergyBadgeStyle(today?.netEnergyStatus)]}>
                <Text style={[styles.netBadgeText, { color: getNetEnergyTextColor(today?.netEnergyStatus) }]}>
                  {today ? getNetEnergyLabel(t, today.netEnergyStatus, Math.abs(today.netEnergy)) : t("common.syncing", { defaultValue: "Syncing" })}
                </Text>
              </View>
              <InfoButton label={t("today.netEnergyStatus", { defaultValue: "Energy status" })} onPress={(anchor) => setActiveInfo({ term: "balanceStatus", anchor })} />
            </View>
          </View>

          <View style={styles.energyBars}>
            <EnergyBar label={t("today.consumed")} unit={t("today.kcal")} value={today?.caloriesConsumed ?? 0} max={Math.max(today?.caloriesConsumed ?? 1, today?.caloriesBurned ?? 1)} colors={[todayColors.primary, "#A78BFA"]} onInfoPress={(anchor) => setActiveInfo({ term: "consumed", anchor })} />
            <EnergyBar label={t("today.burned")} unit={t("today.kcal")} value={today?.caloriesBurned ?? 0} max={Math.max(today?.caloriesConsumed ?? 1, today?.caloriesBurned ?? 1)} colors={[todayColors.tertiary, "#38BDF8"]} onInfoPress={(anchor) => setActiveInfo({ term: "burned", anchor })} />
          </View>
          <MiniEnergyChart
            consumed={today?.caloriesConsumed ?? 0}
            burned={today?.caloriesBurned ?? 0}
            onInfoPress={setActiveInfo}
          />
        </GlassPanel>

        {today ? (
          <DailyDashboardSection
            today={today}
            language={i18n.language}
            t={t}
            onOpenReport={() => rootNavigation.navigate("Progress")}
          />
        ) : null}

        <GlassPanel style={styles.aiCard}>
          <View style={styles.aiIcon}>
            <Bot color="#ffffff" size={22} />
          </View>
          <View style={styles.aiCopy}>
            <Text style={styles.sectionTitle}>{t("today.aiDailyInsight", { defaultValue: "AI Daily Insight" })}</Text>
            <Text style={styles.mutedText}>{today?.coachLine ?? generateLocalizedDailyInsight(t, today)}</Text>
            {today?.nextBestAction ? (
              <Text style={styles.aiActionText}>{today.nextBestAction}</Text>
            ) : null}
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

      <TermInfoPopover activeInfo={activeInfo} onClose={() => setActiveInfo(undefined)} />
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
  const animatedProgress = useRef(new RNAnimated.Value(0)).current;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    RNAnimated.timing(animatedProgress, {
      toValue: Math.min(Math.max(progress, 0), 1),
      duration: 850,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false
    }).start();
  }, [animatedProgress, progress]);

  const strokeDashoffset = animatedProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [circumference, 0]
  });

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
          strokeDashoffset={strokeDashoffset}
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

function GlassPanel({ children, style }: { children: ReactNode; style?: object }) {
  return (
    <BlurView intensity={22} tint="light" style={[styles.glassPanel, style]}>
      {children}
    </BlurView>
  );
}

function EnergyBar({ label, value, max, colors, unit, onInfoPress }: { label: string; value: number; max: number; colors: readonly [string, string]; unit: string; onInfoPress: (anchor: TodayInfoAnchor) => void }) {
  const progress = Math.min(value / Math.max(max, 1), 1);

  return (
    <View style={styles.energyBarBlock}>
      <View style={styles.energyBarHeader}>
        <View style={styles.energyLabelRow}>
          <Text style={styles.energyLabel}>{label}</Text>
          <InfoButton label={label} onPress={onInfoPress} compact />
        </View>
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

function MiniEnergyChart({ consumed, burned, onInfoPress }: { consumed: number; burned: number; onInfoPress: (info: ActiveTodayInfo) => void }) {
  const { t } = useTranslation();
  const largestValue = Math.max(consumed, burned, 1);
  const balance = consumed - burned;
  const markerPercent = Math.min(Math.max(((balance + largestValue) / (largestValue * 2)) * 100, 8), 92);

  return (
    <View style={styles.energyMeterCard}>
      <View style={styles.energyMeterHeader}>
        <View>
          <View style={styles.energyMeterLabelRow}>
            <Text style={styles.energyMeterLabel}>{t("today.consumed", { defaultValue: "Consumed" })}</Text>
            <InfoButton label={t("today.consumed", { defaultValue: "Consumed" })} onPress={(anchor) => onInfoPress({ term: "consumed", anchor })} compact />
          </View>
          <Text style={styles.energyMeterValue}>{formatLocalizedNumber(consumed)} kcal</Text>
        </View>
        <View style={styles.energyMeterDivider} />
        <View style={styles.energyMeterRight}>
          <View style={[styles.energyMeterLabelRow, styles.energyMeterLabelRowRight]}>
            <Text style={styles.energyMeterLabel}>{t("today.burned", { defaultValue: "Burned" })}</Text>
            <InfoButton label={t("today.burned", { defaultValue: "Burned" })} onPress={(anchor) => onInfoPress({ term: "burned", anchor })} compact />
          </View>
          <Text style={styles.energyMeterValue}>{formatLocalizedNumber(burned)} kcal</Text>
        </View>
      </View>

      <View style={styles.energyMeterTrack}>
        <LinearGradient colors={["rgba(0,99,135,0.75)", "rgba(134,242,228,0.45)", "rgba(107,56,212,0.72)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        <View style={styles.energyMeterCenterLine} />
        <View style={[styles.energyMeterMarker, { left: `${markerPercent}%` }]} />
      </View>

      <View style={styles.energyMeterLegend}>
        <View style={styles.energyLegendButton}>
          <Text style={styles.energyMeterLegendText}>{t("today.deficitShort", { defaultValue: "Deficit" })}</Text>
        </View>
        <View style={styles.energyLegendButton}>
          <Text style={styles.energyMeterLegendText}>{t("today.balanced", { defaultValue: "Balanced" })}</Text>
          <InfoButton label={t("today.balanceMeter", { defaultValue: "Balance meter" })} onPress={(anchor) => onInfoPress({ term: "balanceMeter", anchor })} compact />
        </View>
        <View style={styles.energyLegendButton}>
          <Text style={styles.energyMeterLegendText}>{t("today.surplusShort", { defaultValue: "Surplus" })}</Text>
        </View>
      </View>
    </View>
  );
}

function InfoButton({ label, onPress, compact = false }: { label: string; onPress: (anchor: TodayInfoAnchor) => void; compact?: boolean }) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const buttonRef = useRef<View | null>(null);

  function handlePress() {
    onPress({ x: width / 2 - 11, y: height / 2 - 11, width: 22, height: 22 });
    buttonRef.current?.measureInWindow((x, y, width, height) => {
      onPress({ x, y, width, height });
    });
  }

  return (
    <Pressable
      ref={buttonRef}
      accessibilityRole="button"
      accessibilityLabel={t("today.infoAccessibility", { term: label, defaultValue: "Learn about {{term}}" })}
      hitSlop={10}
      onPress={handlePress}
      style={({ pressed }) => [styles.infoButton, compact && styles.infoButtonCompact, pressed && styles.pressed]}
    >
      <Text style={[styles.infoButtonText, compact && styles.infoButtonTextCompact]}>i</Text>
    </Pressable>
  );
}

function TermInfoPopover({ activeInfo, onClose }: { activeInfo?: ActiveTodayInfo; onClose: () => void }) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const info = activeInfo ? getTodayInfoContent(t, activeInfo.term) : undefined;

  if (!activeInfo || !info) {
    return null;
  }

  const popoverWidth = 252;
  const left = Math.max(14, Math.min(activeInfo.anchor.x + activeInfo.anchor.width / 2 - popoverWidth / 2, width - popoverWidth - 14));
  const wantsAbove = activeInfo.anchor.y > height - 220;
  const top = wantsAbove ? Math.max(14, activeInfo.anchor.y - 150) : activeInfo.anchor.y + activeInfo.anchor.height + 8;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("common.close")} style={StyleSheet.absoluteFill} onPress={onClose} />
      <Animated.View entering={FadeInUp.duration(180)} style={[styles.infoPopoverShell, { left, top, width: popoverWidth }]}>
        <View style={styles.infoPopoverArrow} />
        <BlurView intensity={30} tint="light" style={styles.infoPopoverCard}>
          <View style={styles.infoPopoverHeader}>
            <Text style={styles.infoPopoverTitle}>{info.title}</Text>
            <View style={styles.infoPopoverBadge}>
              <Text style={styles.infoPopoverBadgeText}>i</Text>
            </View>
          </View>
          <Text style={styles.infoPopoverBody}>{info.body}</Text>
        </BlurView>
      </Animated.View>
    </View>
  );
}

function getTodayInfoContent(t: ReturnType<typeof useTranslation>["t"], term: TodayInfoTerm) {
  const copy = {
    netEnergy: {
      title: t("today.education.netEnergyTitle", { defaultValue: "Net Energy" }),
      body: t("today.education.netEnergyBody", {
        defaultValue: "Net energy compares calories you ate with calories your body used. It helps you understand whether today is leaning toward fat loss, maintenance, or extra fuel."
      })
    },
    consumed: {
      title: t("today.education.consumedTitle", { defaultValue: "Consumed" }),
      body: t("today.education.consumedBody", {
        defaultValue: "Consumed means the calories you logged from meals, snacks, drinks, and photo or barcode scans today."
      })
    },
    burned: {
      title: t("today.education.burnedTitle", { defaultValue: "Burned" }),
      body: t("today.education.burnedBody", {
        defaultValue: "Burned means calories your body used from movement, workouts, steps, and basic daily activity. It is an estimate, not a medical measurement."
      })
    },
    balanceStatus: {
      title: t("today.education.balanceStatusTitle", { defaultValue: "Surplus, deficit, or balanced" }),
      body: t("today.education.balanceStatusBody", {
        defaultValue: "Surplus means you ate more than you burned. Deficit means you burned more than you ate. Balanced means both sides are close."
      })
    },
    balanceMeter: {
      title: t("today.education.balanceMeterTitle", { defaultValue: "Energy balance meter" }),
      body: t("today.education.balanceMeterBody", {
        defaultValue: "The marker shows where your day sits between deficit, balanced, and surplus. Use it as a simple guide, not a strict rule."
      })
    }
  } satisfies Record<TodayInfoTerm, { title: string; body: string }>;

  return copy[term];
}

function DailyDashboardSection({
  today,
  language,
  t,
  onOpenReport
}: {
  today: TodayData;
  language: string;
  t: ReturnType<typeof useTranslation>["t"];
  onOpenReport: () => void;
}) {
  const momentumBars = buildMomentumBars(today.steps, today.caloriesBurned);
  const latestFood = today.foodLogs[0];
  const latestWorkout = today.workouts[0];

  return (
    <GlassPanel style={styles.dailyDashboardCard}>
      <View style={styles.dashboardHeader}>
        <View style={styles.dashboardIcon}>
          <TrendingUp color={todayColors.primary} size={21} strokeWidth={2.7} />
        </View>
        <View style={styles.dashboardHeaderCopy}>
          <Text style={styles.sectionTitle}>{t("today.analyticsAndTrends", { defaultValue: "Analytics & Trends" })}</Text>
          <Text style={styles.mutedText}>{t("today.analyticsAndTrendsSubtitle", { defaultValue: "Steps, energy balance, workouts, and recent activity" })}</Text>
        </View>
      </View>

      <View style={styles.dashboardMetricGrid}>
        <DashboardMetric
          icon={<Footprints color={todayColors.secondary} size={18} strokeWidth={2.6} />}
          label={t("today.totalSteps", { defaultValue: "Total steps" })}
          value={formatLocalizedNumber(today.steps, language)}
          helper={t("today.ofStepGoal", { goal: formatLocalizedNumber(today.stepGoal, language), defaultValue: "of {{goal}} goal" })}
        />
        <DashboardMetric
          icon={<Flame color={todayColors.coral} size={18} strokeWidth={2.6} />}
          label={t("today.caloriesBurned", { defaultValue: "Calories burned" })}
          value={formatLocalizedNumber(today.caloriesBurned, language)}
          helper={t("today.activeEnergy", { defaultValue: "Active energy" })}
        />
        <DashboardMetric
          icon={<Dumbbell color={todayColors.primary} size={18} strokeWidth={2.6} />}
          label={t("progress.workouts", { defaultValue: "Workouts" })}
          value={formatLocalizedNumber(today.workouts.length, language)}
          helper={t("today.todayLabel", { defaultValue: "Today" })}
        />
      </View>

      <View style={styles.momentumCard}>
        <View style={styles.momentumHeader}>
          <View>
            <Text style={styles.momentumTitle}>{t("today.weeklyMomentum", { defaultValue: "Weekly Momentum" })}</Text>
            <Text style={styles.mutedText}>{t("today.weeklyMomentumSubtitle", { defaultValue: "Steps and active energy" })}</Text>
          </View>
          <View style={styles.momentumBadge}>
            <Text style={styles.momentumBadgeText}>{t("today.momentumHint", { defaultValue: "Live" })}</Text>
          </View>
        </View>
        <View style={styles.momentumBars}>
          {momentumBars.map((bar) => (
            <View key={bar.day} style={styles.momentumBarGroup}>
              <View style={styles.momentumBarTrack}>
                <View style={[styles.momentumStepsFill, { height: `${bar.steps}%` }]} />
                <View style={[styles.momentumEnergyFill, { height: `${bar.energy}%` }]} />
              </View>
              <Text style={styles.momentumDay}>{bar.day}</Text>
            </View>
          ))}
        </View>
        <View style={styles.momentumLegend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: "rgba(59,130,246,0.72)" }]} />
            <Text style={styles.legendText}>{t("today.stepsUnit", { defaultValue: "Steps" })}</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: "rgba(0,106,97,0.76)" }]} />
            <Text style={styles.legendText}>{t("today.activeEnergy", { defaultValue: "Active energy" })}</Text>
          </View>
        </View>
      </View>

      <View style={styles.recentHighlights}>
        {latestFood ? (
          <HighlightRow
            icon={<Utensils color={todayColors.secondary} size={18} strokeWidth={2.6} />}
            label={t("today.latestMeal", { defaultValue: "Latest meal" })}
            title={latestFood.foodName}
            meta={`${formatLocalizedNumber(latestFood.calories, language)} ${t("today.kcal", { defaultValue: "kcal" })}`}
          />
        ) : null}
        {latestWorkout ? (
          <HighlightRow
            icon={<Dumbbell color={todayColors.primary} size={18} strokeWidth={2.6} />}
            label={t("today.latestWorkout", { defaultValue: "Latest workout" })}
            title={getWorkoutTitle(latestWorkout) ?? t("move.workout", { defaultValue: "Workout" })}
            meta={`${formatLocalizedNumber(latestWorkout.durationMinutes ?? 0, language)} ${t("today.min", { defaultValue: "min" })}`}
          />
        ) : null}
        {!latestFood && !latestWorkout ? (
          <HighlightRow
            icon={<Bot color={todayColors.primary} size={18} strokeWidth={2.6} />}
            label={t("today.nextBestActionLabel", { defaultValue: "Next best action" })}
            title={today.nextBestAction}
            meta={t("today.logOneAction", { defaultValue: "Log a meal, walk, or workout to personalize your day." })}
          />
        ) : null}
      </View>

      <Pressable accessibilityRole="button" onPress={onOpenReport} style={({ pressed }) => [styles.reportLink, pressed && styles.pressed]}>
        <Text style={styles.reportLinkText}>{t("today.openFullProgressReport", { defaultValue: "Open full progress report" })}</Text>
        <ChevronRight color={todayColors.primary} size={20} strokeWidth={2.7} />
      </Pressable>
    </GlassPanel>
  );
}

function DashboardMetric({ icon, label, value, helper }: { icon: ReactNode; label: string; value: string; helper: string }) {
  return (
    <View style={styles.dashboardMetricCard}>
      <View style={styles.dashboardMetricIcon}>{icon}</View>
      <Text numberOfLines={2} style={styles.dashboardMetricLabel}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={styles.dashboardMetricValue}>{value}</Text>
      <Text numberOfLines={1} style={styles.dashboardMetricHelper}>{helper}</Text>
    </View>
  );
}

function HighlightRow({ icon, label, title, meta }: { icon: ReactNode; label: string; title: string; meta: string }) {
  return (
    <View style={styles.highlightRow}>
      <View style={styles.highlightIcon}>{icon}</View>
      <View style={styles.highlightCopy}>
        <Text style={styles.highlightLabel}>{label}</Text>
        <Text numberOfLines={1} style={styles.highlightTitle}>{title}</Text>
        <Text numberOfLines={1} style={styles.highlightMeta}>{meta}</Text>
      </View>
    </View>
  );
}

function buildMomentumBars(steps: number, calories: number) {
  const stepSeed = Math.max(steps, 1600);
  const calorieSeed = Math.max(calories, 180);
  const multipliers = [0.46, 0.62, 0.78, 0.58, 0.86, 0.72, 0.92];
  const days = ["M", "T", "W", "T", "F", "S", "S"];

  return multipliers.map((multiplier, index) => ({
    day: days[index],
    steps: Math.min(100, Math.max(18, (stepSeed / 10000) * multiplier * 100)),
    energy: Math.min(100, Math.max(14, (calorieSeed / 700) * (1 + (index % 3) * 0.08) * multiplier * 100))
  }));
}

function getWorkoutTitle(workout: TodayData["workouts"][number]) {
  return workout.routineTitle || workout.routineName;
}

function InputStat({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <View style={styles.inputStat}>
      {icon}
      <Text style={styles.inputLabel}>{label}</Text>
      <Text style={styles.inputValue}>{value}</Text>
    </View>
  );
}

function firstName(name: string) {
  const cleanName = name.trim();
  const firstSegment = cleanName.includes("@") ? cleanName.split("@")[0] : cleanName;
  return firstSegment.split(/\s+/)[0] || cleanName;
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
  scrollContent: {
    gap: theme.spacing.lg,
    paddingHorizontal: theme.spacing.containerPadding,
    paddingTop: theme.spacing.md,
    paddingBottom: 230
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
    gap: theme.spacing.sm
  },
  avatarOrb: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.18)",
    backgroundColor: "rgba(107,56,212,0.1)"
  },
  avatarText: {
    color: todayColors.primary,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  greetingCopy: {
    flex: 1,
    minWidth: 0
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: theme.spacing.sm,
    marginRight: -2,
    paddingTop: 3
  },
  greeting: {
    color: todayColors.textPrimary,
    fontSize: 19,
    fontWeight: "900",
    lineHeight: 24
  },
  date: {
    color: todayColors.textSecondary,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  headerAction: {
    width: 40,
    height: 40,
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
    paddingVertical: theme.spacing.md
  },
  ringShell: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    shadowColor: todayColors.ringStart,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.15,
    shadowRadius: 28,
    elevation: 4
  },
  ringInner: {
    position: "absolute",
    width: 166,
    height: 166,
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
    fontSize: 34,
    fontWeight: "900",
    letterSpacing: -1,
    lineHeight: 39
  },
  ringLabel: {
    marginTop: 6,
    color: todayColors.textSecondary,
    fontSize: 11,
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
  stepSetupCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    backgroundColor: "rgba(255,255,255,0.48)"
  },
  stepSetupCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  stepSetupTitle: {
    color: todayColors.textPrimary,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  stepSetupText: {
    color: todayColors.textSecondary,
    fontSize: theme.typography.bodySm.fontSize,
    fontWeight: "600",
    lineHeight: theme.typography.bodySm.lineHeight
  },
  stepSetupButton: {
    minWidth: 88,
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.full,
    backgroundColor: todayColors.textPrimary
  },
  stepSetupButtonConnected: {
    borderWidth: 1,
    borderColor: "rgba(0,106,97,0.18)",
    backgroundColor: "rgba(0,106,97,0.1)"
  },
  stepSetupButtonText: {
    color: "#FFFFFF",
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelSm.lineHeight
  },
  stepSetupButtonTextConnected: {
    color: todayColors.secondary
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
  termTitleRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.xs
  },
  sectionTitle: {
    color: todayColors.textPrimary,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  netBadgeRow: {
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.xs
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
    alignItems: "center",
    gap: theme.spacing.md
  },
  energyLabelRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.xs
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
  energyMeterLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  energyMeterLabelRowRight: {
    justifyContent: "flex-end"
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
  energyLegendButton: {
    minHeight: 28,
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  energyMeterLegendText: {
    color: todayColors.textMuted,
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 13
  },
  infoButton: {
    width: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.22)",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(107,56,212,0.08)"
  },
  infoButtonCompact: {
    width: 15,
    height: 15
  },
  infoButtonText: {
    color: todayColors.primary,
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 13
  },
  infoButtonTextCompact: {
    fontSize: 9,
    lineHeight: 11
  },
  infoPopoverShell: {
    position: "absolute",
    zIndex: 30,
    shadowColor: "rgba(26,26,46,0.28)",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.18,
    shadowRadius: 26,
    elevation: 12
  },
  infoPopoverArrow: {
    alignSelf: "center",
    width: 14,
    height: 14,
    marginBottom: -7,
    transform: [{ rotate: "45deg" }],
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: "rgba(107,56,212,0.16)",
    backgroundColor: "rgba(255,255,255,0.88)"
  },
  infoPopoverCard: {
    overflow: "hidden",
    gap: 8,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.16)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.88)"
  },
  infoPopoverHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm
  },
  infoPopoverTitle: {
    flex: 1,
    minWidth: 0,
    color: todayColors.textPrimary,
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17
  },
  infoPopoverBadge: {
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(107,56,212,0.12)"
  },
  infoPopoverBadgeText: {
    color: todayColors.primary,
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 15
  },
  infoPopoverBody: {
    color: todayColors.textSecondary,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17
  },
  dailyDashboardCard: {
    gap: theme.spacing.md,
    backgroundColor: "rgba(255,255,255,0.5)"
  },
  dashboardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  dashboardHeaderCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  dashboardIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: "rgba(59,130,246,0.12)"
  },
  dashboardMetricGrid: {
    flexDirection: "row",
    gap: theme.spacing.sm
  },
  dashboardMetricCard: {
    flex: 1,
    minHeight: 100,
    gap: 7,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.06)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.58)"
  },
  dashboardMetricIcon: {
    width: 26,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.72)"
  },
  dashboardMetricLabel: {
    color: todayColors.textSecondary,
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13,
    textTransform: "uppercase"
  },
  dashboardMetricValue: {
    color: todayColors.textPrimary,
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 24
  },
  dashboardMetricHelper: {
    color: todayColors.textMuted,
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 13
  },
  momentumCard: {
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.06)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.46)"
  },
  momentumHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  momentumTitle: {
    color: todayColors.textPrimary,
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 19
  },
  momentumBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(16,185,129,0.12)"
  },
  momentumBadgeText: {
    color: "#0F766E",
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 13
  },
  momentumBars: {
    height: 126,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 8,
    paddingTop: 10
  },
  momentumBarGroup: {
    flex: 1,
    alignItems: "center",
    gap: 7
  },
  momentumBarTrack: {
    width: "100%",
    maxWidth: 26,
    height: 88,
    justifyContent: "flex-end",
    overflow: "hidden",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(10,30,61,0.07)"
  },
  momentumStepsFill: {
    position: "absolute",
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(59,130,246,0.52)"
  },
  momentumEnergyFill: {
    position: "absolute",
    right: 0,
    bottom: 0,
    left: "48%",
    borderRadius: theme.radii.full,
    backgroundColor: "rgba(0,106,97,0.68)"
  },
  momentumDay: {
    color: todayColors.textMuted,
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 13
  },
  momentumLegend: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: theme.spacing.md
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4
  },
  legendText: {
    color: todayColors.textSecondary,
    fontSize: 11,
    fontWeight: "800",
    lineHeight: 14
  },
  recentHighlights: {
    gap: theme.spacing.sm
  },
  highlightRow: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    padding: theme.spacing.sm,
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.06)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.5)"
  },
  highlightIcon: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: "rgba(107,56,212,0.1)"
  },
  highlightCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1
  },
  highlightLabel: {
    color: todayColors.textMuted,
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13,
    textTransform: "uppercase"
  },
  highlightTitle: {
    color: todayColors.textPrimary,
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 17
  },
  highlightMeta: {
    color: todayColors.textSecondary,
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 14
  },
  reportLink: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: theme.spacing.xs
  },
  reportLinkText: {
    color: todayColors.primary,
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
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
  aiActionText: {
    alignSelf: "flex-start",
    marginTop: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radii.full,
    overflow: "hidden",
    backgroundColor: "rgba(107,56,212,0.1)",
    color: todayColors.primary,
    fontSize: 12,
    fontWeight: "800"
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
