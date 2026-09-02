import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useFonts } from "expo-font";
import { BeVietnamPro_400Regular, BeVietnamPro_700Bold } from "@expo-google-fonts/be-vietnam-pro";
import { Manrope_400Regular, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { ArrowDown, ArrowUp, Bell, CalendarRange, ChevronLeft, Dumbbell, FileDown, Flame, Footprints, Settings, TrendingUp } from "lucide-react-native";
import type { TFunction } from "i18next";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { Easing as ReanimatedEasing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Path, Stop, Text as SvgText } from "react-native-svg";
import { useTranslation } from "react-i18next";

import { AppScreen } from "../components";
import { EducationInfoButton, type EducationTerm } from "../components/education";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import {
  exportAnalyticsReport,
  loadAnalyticsDashboard,
  type AnalyticsDashboardData,
  type AnalyticsRange
} from "../services/AnalyticsService";
import { HapticService } from "../services/HapticService";
import { formatLocalizedNumber } from "../utils/localeFormat";

const avatarUrl =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuDL1Q7AC5rj-LNtl4Wo-hOek-NVHoUn6gZ6mvLO9chlLmDeVNeOekTbzmQNVY1QDdRnQPklPa0FjEa18f3ekFxOl7X9RFyildcOoEWCKW6cc0Q0Q8fGNDNfAEwE-MhKSVNccb17Ecxs0mgvqWtIQyFO3pe0-g6G6Y_1L26d4ImQ63NvKZ-tUHMbfqKgc8zScC2wGUDDElrn6ldS5rtM1twMvhK0JdmhVGwbfe9QFZJI2UrRKvRjF1ZBren23KOA0gq85VnTP8b0QYA";

const progressColors = {
  background: "#F5F0EB",
  card: "#FFFFFF",
  cardSoft: "rgba(255,255,255,0.85)",
  border: "rgba(255,255,255,0.65)",
  primary: "#1A1A2E",
  primarySoft: "#494454",
  accent: "#6B38D4",
  purple: "#A855F7",
  success: "#34D399",
  warning: "#FBBF24",
  danger: "#F87171",
  secondaryText: "#494454",
  mutedText: "#817B88",
  chartLine: "rgba(73,68,84,0.12)"
};

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const ranges: Array<{ id: AnalyticsRange; labelKey: string }> = [
  { id: "week", labelKey: "progress.week" },
  { id: "month", labelKey: "progress.month" },
  { id: "quarter", labelKey: "progress.quarter" }
];

export function ProgressScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const { profile } = useProfile();
  const [fontsLoaded] = useFonts({ Manrope: Manrope_400Regular, ManropeBold: Manrope_700Bold, ManropeExtraBold: Manrope_800ExtraBold, BeVietnamPro: BeVietnamPro_400Regular, BeVietnamProBold: BeVietnamPro_700Bold });
  const { width } = useWindowDimensions();
  const [range, setRange] = useState<AnalyticsRange>("week");
  const [analytics, setAnalytics] = useState<AnalyticsDashboardData>();
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState<string | undefined>();
  const stepCardFloat = useSharedValue(0);
  const calorieCardFloat = useSharedValue(0);

  const contentWidth = Math.min(Math.max(width - 80, 260), 560);
  const isCompactStats = contentWidth < 390;
  const statCardWidth = isCompactStats ? (contentWidth - 12) / 2 : (contentWidth - 24) / 3;
  const chartWidth = Math.min(520, Math.max(280, contentWidth - 32));
  const compactChartLabels = useMemo(() => buildCompactChartLabels(analytics, t), [analytics, t]);
  const maxSteps = useMemo(() => Math.max(1, ...(analytics?.series.map((day) => day.steps) ?? [1])), [analytics]);
  const dateRange = useMemo(() => buildDateRangeLabel(analytics), [analytics]);

  useEffect(() => {
    stepCardFloat.value = withRepeat(
      withTiming(1, {
        duration: 3600,
        easing: ReanimatedEasing.inOut(ReanimatedEasing.ease)
      }),
      -1,
      true
    );
    calorieCardFloat.value = withDelay(
      540,
      withRepeat(
        withTiming(1, {
          duration: 4000,
          easing: ReanimatedEasing.inOut(ReanimatedEasing.ease)
        }),
        -1,
        true
      )
    );
  }, [calorieCardFloat, stepCardFloat]);

  const stepChartFloatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -3 * stepCardFloat.value }]
  }));

  const calorieChartFloatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -3 * calorieCardFloat.value }]
  }));

  const loadAnalytics = useCallback(async () => {
    if (!user) {
      setAnalytics(undefined);
      return;
    }

    setLoading(true);
    setNotice(undefined);

    try {
      setAnalytics(await loadAnalyticsDashboard(user.id, range, profile));
    } catch (error) {
      setNotice(getErrorMessage(error, t("progress.loadFailed", { defaultValue: "Could not load progress analytics." })));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [profile, range, user]);

  useFocusEffect(
    useCallback(() => {
      void loadAnalytics();
    }, [loadAnalytics])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void loadAnalytics();
  }, [loadAnalytics]);

  if (!fontsLoaded) {
    return <AppScreen scroll={false} contentStyle={styles.container}><View style={styles.loadingState}><ActivityIndicator color={progressColors.accent} /><Text style={styles.loadingText}>Loading progress...</Text></View></AppScreen>;
  }

  async function handleExport() {
    if (!analytics || exporting) {
      return;
    }

    HapticService.selection();
    setExporting(true);
    setNotice(undefined);

    try {
      setNotice(await exportAnalyticsReport(analytics, profile));
    } catch (error) {
      setNotice(getErrorMessage(error, t("progress.exportFailed", { defaultValue: "Could not export progress report." })));
    } finally {
      setExporting(false);
    }
  }

  function selectRange(nextRange: AnalyticsRange) {
    HapticService.selection();
    setRange(nextRange);
  }

  return (
    <AppScreen scroll={false} contentStyle={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={progressColors.accent} />}
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("common.back", { defaultValue: "Back" })}
              onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate("Main", { screen: "Profile" })}
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            >
              <ChevronLeft color={progressColors.accent} size={20} strokeWidth={2.8} />
              <Text style={styles.backButtonText}>{t("common.back", { defaultValue: "Back" })}</Text>
            </Pressable>
            <View style={styles.avatarContainer}>
              <Image source={{ uri: avatarUrl }} style={styles.avatar} />
            </View>
            <View>
              <Text style={styles.headerTitle}>{toTitleCase(t("progress.title"))}</Text>
              <Text style={styles.headerSubtitle} numberOfLines={2}>{toTitleCase(t("progress.subtitle"))}</Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("notifications.title", { defaultValue: "Notifications" })}
              onPress={() => navigation.navigate("Notifications")}
              style={({ pressed }) => [styles.notificationButton, pressed && styles.pressed]}
            >
              <Bell color={progressColors.primary} size={18} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("settings.title", { defaultValue: "Settings" })}
              onPress={() => navigation.navigate("Settings")}
              style={({ pressed }) => [styles.notificationButton, pressed && styles.pressed]}
            >
              <Settings color={progressColors.primary} size={18} />
            </Pressable>
          </View>
        </View>

        <BlurView intensity={24} tint="light" style={styles.pillsContainer}>
          {ranges.map((item) => {
            const selected = item.id === range;

            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => selectRange(item.id)}
                style={({ pressed }) => [styles.pill, selected && styles.pillActive, pressed && styles.pressed]}
              >
                <Text style={[styles.pillText, selected && styles.pillTextActive]}>{t(item.labelKey)}</Text>
              </Pressable>
            );
          })}
        </BlurView>

        {notice ? (
          <BlurView intensity={18} tint="light" style={styles.noticeCard}>
            <CalendarRange color={progressColors.accent} size={18} />
            <Text style={styles.noticeText}>{notice}</Text>
          </BlurView>
        ) : null}

        {loading && !analytics ? (
          <BlurView intensity={20} tint="light" style={styles.loadingCard}>
            <ActivityIndicator color={progressColors.accent} />
            <Text style={styles.noticeText}>{t("common.loading")}</Text>
          </BlurView>
        ) : null}

        {analytics ? (
          <>
            <View style={styles.statsRow}>
              <StatCard
                cardWidth={statCardWidth}
                icon={<Footprints color={progressColors.accent} size={18} />}
                label={t("progress.totalSteps")}
                value={formatLocalizedNumber(analytics.summary.totalSteps, i18n.language)}
                subtext={t("progress.avg", { steps: formatLocalizedNumber(Math.round(analytics.summary.totalSteps / analytics.days), i18n.language), defaultValue: `Avg: ${Math.round(analytics.summary.totalSteps / analytics.days).toLocaleString()}/day` })}
                change={analytics.summary.stepChangePercent}
                color={progressColors.primary}
                educationTerm="steps"
              />
              <StatCard
                cardWidth={statCardWidth}
                icon={<Flame color={progressColors.success} size={18} />}
                label={t("progress.caloriesBurned")}
                value={formatLocalizedNumber(analytics.summary.totalCaloriesBurned, i18n.language)}
                subtext={t("progress.activeEnergy", { defaultValue: "Active energy" })}
                change={analytics.summary.calorieChangePercent}
                color={progressColors.primary}
                educationTerm="burned"
              />
              <StatCard
                cardWidth={statCardWidth}
                icon={<Dumbbell color={progressColors.purple} size={18} />}
                label={t("progress.workouts", { defaultValue: t("progress.workoutsCompleted") })}
                value={formatLocalizedNumber(analytics.summary.workoutsCompleted, i18n.language)}
                subtext={t("progress.thisWeek", { period: t(`progress.${range}`), defaultValue: `This ${range}` })}
                change={analytics.summary.workoutChangePercent}
                color={progressColors.primary}
                educationTerm="workouts"
              />
            </View>

            <Animated.View style={[styles.chartMotionWrap, stepChartFloatStyle]}>
              <BlurView intensity={22} tint="light" style={styles.chartCard}>
                <View style={styles.chartHeader}>
                  <View>
                    <View style={styles.educationLabelRow}>
                      <Text style={styles.chartTitle}>{t("progress.stepTrends", { defaultValue: t("progress.stepsTrend") })}</Text>
                      <EducationInfoButton term="steps" label={t("progress.stepTrends", { defaultValue: t("progress.stepsTrend") })} compact />
                    </View>
                  </View>
                  <Text style={styles.chartDateRange}>{dateRange}</Text>
                </View>
                <AnimatedStepChart values={analytics.series.map((day) => day.steps)} labels={compactChartLabels} maxValue={maxSteps} />
              </BlurView>
            </Animated.View>

            <View style={styles.chartsRow}>
              <Animated.View style={[styles.chartMotionWrap, calorieChartFloatStyle]}>
                <BlurView intensity={22} tint="light" style={styles.calorieChartCard}>
                  <View style={styles.chartHeader}>
                    <View style={styles.educationLabelRow}>
                      <Text style={styles.chartTitle}>{t("progress.calorieBalance")}</Text>
                      <EducationInfoButton term="netEnergy" label={t("progress.calorieBalance")} compact />
                    </View>
                    <Text style={styles.chartDateRange}>{dateRange}</Text>
                  </View>
                  <AnimatedCalorieChart
                    width={chartWidth}
                    consumed={normalizeChartData(analytics.series.map((day) => day.caloriesConsumed))}
                    burned={normalizeChartData(analytics.series.map((day) => day.caloriesBurned))}
                    labels={compactChartLabels}
                  />
                </BlurView>
              </Animated.View>

              <BlurView intensity={22} tint="light" style={styles.goalCard}>
                <Text style={styles.chartTitle}>{t("progress.goalProgress", { defaultValue: "Goal Progress" })}</Text>
                <View style={styles.goalRings}>
                  <GoalRing label={t("progress.stepsGoal", { defaultValue: t("today.steps") })} value={analytics.progress.stepGoalPercent} colors={[progressColors.accent, progressColors.purple]} gradientId="stepsGoalGradient" />
                  <GoalRing label={t("progress.caloriesGoal", { defaultValue: t("today.calories") })} value={analytics.progress.calorieGoalPercent} colors={[progressColors.success, progressColors.accent]} gradientId="calorieGoalGradient" />
                  <GoalRing label={t("progress.workoutsGoal", { defaultValue: t("progress.workoutsCompleted") })} value={analytics.progress.workoutGoalPercent} colors={[progressColors.purple, progressColors.primarySoft]} gradientId="workoutGoalGradient" />
                </View>
              </BlurView>
            </View>

            <LinearGradient colors={[progressColors.accent, progressColors.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.insightCard}>
              <View style={styles.insightHeader}>
                <TrendingUp color="#ffffff" size={20} />
                <Text style={styles.insightTitle}>{t("progress.insights", { defaultValue: "FitAI Insights" })}</Text>
              </View>
              {analytics.insights.map((insight, index) => (
                <View key={insight} style={styles.insightRow}>
                  <View style={[styles.insightNumber, index === 1 && styles.insightNumberWarm, index === 2 && styles.insightNumberCool]}>
                    <Text style={styles.insightNumberText}>{formatLocalizedNumber(index + 1, i18n.language)}</Text>
                  </View>
                  <Text style={styles.insightText}>{insight}</Text>
                </View>
              ))}
            </LinearGradient>

            <Pressable accessibilityRole="button" disabled={exporting} onPress={handleExport} style={({ pressed }) => [styles.exportButton, pressed && styles.pressed]}>
              <LinearGradient colors={[progressColors.accent, progressColors.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.exportGradient}>
                <FileDown color="#ffffff" size={21} />
                <Text style={styles.exportText}>{exporting ? t("progress.preparing", { defaultValue: "Preparing..." }) : t("progress.exportReport")}</Text>
              </LinearGradient>
            </Pressable>
          </>
        ) : null}

        <View style={styles.bottomSpacer} />
      </ScrollView>

    </AppScreen>
  );
}

function StatCard({
  cardWidth,
  icon,
  label,
  value,
  subtext,
  change,
  color,
  educationTerm
}: {
  cardWidth: number;
  icon: React.ReactNode;
  label: string;
  value: string;
  subtext: string;
  change: number;
  color: string;
  educationTerm?: EducationTerm;
}) {
  const { i18n } = useTranslation();
  const isPositive = change >= 0;
  const TrendIcon = isPositive ? ArrowUp : ArrowDown;
  const trendColor = isPositive ? progressColors.success : progressColors.danger;

  return (
    <BlurView intensity={22} tint="light" style={[styles.statCard, { width: cardWidth }]}>
      <View style={styles.statCardHeader}>
        {icon}
        <View style={[styles.statChange, isPositive ? styles.statChangePositive : styles.statChangeNegative]}>
          <TrendIcon color={trendColor} size={11} strokeWidth={3} />
          <Text style={[styles.statChangeText, isPositive ? styles.statChangeTextPositive : styles.statChangeTextNegative]}>
            {formatLocalizedNumber(Math.abs(change), i18n.language)}%
          </Text>
        </View>
      </View>
      <View style={[styles.educationLabelRow, styles.statEducationRow]}>
        <Text style={styles.statCardLabel}>{label}</Text>
        {educationTerm ? <EducationInfoButton term={educationTerm} label={label} compact /> : null}
      </View>
      <Text style={[styles.statCardValue, { color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
        {value}
      </Text>
      <Text style={styles.statCardSubtext}>{subtext}</Text>
    </BlurView>
  );
}

function AnimatedStepChart({ values, labels, maxValue }: { values: number[]; labels: string[]; maxValue: number }) {
  const progress = useSharedValue(0);
  const chartValues = values.length ? values : [0, 0, 0, 0, 0, 0, 0];
  const linePath = buildSmoothPath(chartValues, maxValue, 400, 118, 18);
  const flatPath = buildFlatPath(chartValues.length, 400, 122);
  const areaPath = `${linePath} L400,132 L0,132 Z`;
  const flatAreaPath = `${flatPath} L400,132 L0,132 Z`;

  useEffect(() => {
    progress.value = 0;
    progress.value = withTiming(1, {
      duration: 2200,
      easing: ReanimatedEasing.inOut(ReanimatedEasing.ease)
    });
  }, [linePath, progress]);

  const animatedLineProps = useAnimatedProps(() => ({
    strokeDashoffset: 520 * (1 - progress.value)
  }));

  const animatedAreaProps = useAnimatedProps(() => ({
    d: progress.value < 0.03 ? flatAreaPath : areaPath,
    opacity: progress.value * 0.95
  }));

  return (
    <View style={styles.chartCanvas}>
      <Svg height={168} width="100%" viewBox="0 0 400 168">
        <Defs>
          <SvgLinearGradient id="stepAreaGradient" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={progressColors.accent} stopOpacity={0.3} />
            <Stop offset="58%" stopColor={progressColors.purple} stopOpacity={0.12} />
            <Stop offset="100%" stopColor={progressColors.purple} stopOpacity={0} />
          </SvgLinearGradient>
          <SvgLinearGradient id="stepStrokeGradient" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor={progressColors.accent} />
            <Stop offset="50%" stopColor={progressColors.purple} />
            <Stop offset="100%" stopColor={progressColors.purple} />
          </SvgLinearGradient>
        </Defs>
        {[34, 66, 98, 130].map((y) => (
          <Path key={y} d={`M0,${y} H400`} stroke={progressColors.chartLine} strokeWidth={1} />
        ))}
        <AnimatedPath animatedProps={animatedAreaProps} fill="url(#stepAreaGradient)" />
        <AnimatedPath animatedProps={animatedLineProps} d={linePath} fill="none" stroke="url(#stepStrokeGradient)" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={520} />
        {chartValues.map((value, index) => {
          const point = buildPoint(value, index, chartValues.length, maxValue, 400, 118, 18);
          return <Circle key={`step-dot-${index}`} cx={point.x} cy={point.y} r={3.2} fill={progressColors.accent} opacity={0.8} />;
        })}
        {labels.map((label, index) => (
          <SvgText key={`${label}-${index}`} x={(index / Math.max(labels.length - 1, 1)) * 400} y={156} fill={progressColors.secondaryText} fontSize={10} fontWeight="700" textAnchor="middle">
            {label || " "}
          </SvgText>
        ))}
      </Svg>
    </View>
  );
}

function AnimatedCalorieChart({ width, consumed, burned, labels }: { width: number; consumed: number[]; burned: number[]; labels: string[] }) {
  const { t } = useTranslation();
  const consumedProgress = useSharedValue(0);
  const burnedProgress = useSharedValue(0);
  const allValues = [...consumed, ...burned];
  const maxValue = Math.max(1, ...allValues);
  const consumedPath = buildSmoothPath(consumed, maxValue, 400, 104, 20);
  const burnedPath = buildSmoothPath(burned, maxValue, 400, 104, 20);
  const consumedFlatPath = buildFlatPath(Math.max(consumed.length, 2), 400, 126);
  const burnedFlatPath = buildFlatPath(Math.max(burned.length, 2), 400, 126);
  const consumedAreaPath = `${consumedPath} L400,128 L0,128 Z`;
  const burnedAreaPath = `${burnedPath} L400,128 L0,128 Z`;
  const consumedFlatAreaPath = `${consumedFlatPath} L400,128 L0,128 Z`;
  const burnedFlatAreaPath = `${burnedFlatPath} L400,128 L0,128 Z`;

  useEffect(() => {
    consumedProgress.value = 0;
    burnedProgress.value = 0;
    burnedProgress.value = withTiming(1, {
      duration: 2200,
      easing: ReanimatedEasing.inOut(ReanimatedEasing.ease)
    });
    consumedProgress.value = withDelay(
      420,
      withTiming(1, {
        duration: 2200,
        easing: ReanimatedEasing.inOut(ReanimatedEasing.ease)
      })
    );
  }, [burnedPath, consumedPath, burnedProgress, consumedProgress]);

  const burnedProps = useAnimatedProps(() => ({
    strokeDashoffset: 560 * (1 - burnedProgress.value)
  }));
  const consumedProps = useAnimatedProps(() => ({
    strokeDashoffset: 560 * (1 - consumedProgress.value)
  }));
  const consumedAreaProps = useAnimatedProps(() => ({
    d: consumedProgress.value < 0.03 ? consumedFlatAreaPath : consumedAreaPath,
    opacity: consumedProgress.value * 0.9
  }));
  const burnedAreaProps = useAnimatedProps(() => ({
    d: burnedProgress.value < 0.03 ? burnedFlatAreaPath : burnedAreaPath,
    opacity: burnedProgress.value * 0.75
  }));

  return (
    <View style={[styles.calorieSvgChart, { width }]}>
      <Svg height={158} width="100%" viewBox="0 0 400 158">
        <Defs>
          <SvgLinearGradient id="consumedStrokeGradient" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor={progressColors.accent} />
            <Stop offset="100%" stopColor={progressColors.purple} />
          </SvgLinearGradient>
          <SvgLinearGradient id="burnedStrokeGradient" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor={progressColors.success} />
            <Stop offset="100%" stopColor={progressColors.accent} />
          </SvgLinearGradient>
          <SvgLinearGradient id="consumedAreaGradient" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={progressColors.accent} stopOpacity={0.24} />
            <Stop offset="60%" stopColor={progressColors.purple} stopOpacity={0.08} />
            <Stop offset="100%" stopColor={progressColors.purple} stopOpacity={0} />
          </SvgLinearGradient>
          <SvgLinearGradient id="burnedAreaGradient" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={progressColors.success} stopOpacity={0.22} />
            <Stop offset="70%" stopColor={progressColors.accent} stopOpacity={0.08} />
            <Stop offset="100%" stopColor={progressColors.accent} stopOpacity={0} />
          </SvgLinearGradient>
        </Defs>
        {[32, 64, 96, 128].map((y) => (
          <Path key={y} d={`M0,${y} H400`} stroke={progressColors.chartLine} strokeWidth={1} />
        ))}
        <AnimatedPath animatedProps={consumedAreaProps} fill="url(#consumedAreaGradient)" />
        <AnimatedPath animatedProps={burnedAreaProps} fill="url(#burnedAreaGradient)" />
        <AnimatedPath d={consumedPath} fill="none" stroke={progressColors.accent} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" opacity={0.12} />
        <AnimatedPath d={burnedPath} fill="none" stroke={progressColors.success} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" opacity={0.1} />
        <AnimatedPath animatedProps={consumedProps} d={consumedPath} fill="none" stroke="url(#consumedStrokeGradient)" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={560} />
        <AnimatedPath animatedProps={burnedProps} d={burnedPath} fill="none" stroke="url(#burnedStrokeGradient)" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="7 7" />
        {consumed.map((value, index) => {
          const point = buildPoint(value, index, consumed.length, maxValue, 400, 104, 20);
          return (
            <Circle key={`consumed-dot-${index}`} cx={point.x} cy={point.y} r={index === consumed.length - 1 ? 4 : 2.6} fill={progressColors.accent} stroke="#FFFFFF" strokeWidth={1.6} />
          );
        })}
        {burned.map((value, index) => {
          const point = buildPoint(value, index, burned.length, maxValue, 400, 104, 20);
          return (
            <Circle key={`burned-dot-${index}`} cx={point.x} cy={point.y} r={index === burned.length - 1 ? 4 : 2.6} fill={progressColors.success} stroke="#FFFFFF" strokeWidth={1.6} />
          );
        })}
        {labels.map((label, index) => (
          <SvgText key={`${label}-${index}`} x={(index / Math.max(labels.length - 1, 1)) * 400} y={148} fill={progressColors.secondaryText} fontSize={10} fontWeight="700" textAnchor="middle">
            {label || " "}
          </SvgText>
        ))}
      </Svg>
      <View style={styles.calorieLegend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: progressColors.accent }]} />
          <Text style={styles.legendText}>{t("today.consumed", { defaultValue: "Consumed" })}</Text>
          <EducationInfoButton term="consumed" label={t("today.consumed", { defaultValue: "Consumed" })} compact />
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: progressColors.success }]} />
          <Text style={styles.legendText}>{t("today.burned", { defaultValue: "Burned" })}</Text>
          <EducationInfoButton term="burned" label={t("today.burned", { defaultValue: "Burned" })} compact />
        </View>
      </View>
    </View>
  );
}

function GoalRing({ label, value, colors, gradientId }: { label: string; value: number; colors: [string, string]; gradientId: string }) {
  const progress = useSharedValue(0);
  const percent = Math.round(value * 100);
  const size = 78;
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    progress.value = 0;
    progress.value = withTiming(Math.min(Math.max(value, 0), 1), {
      duration: 1700,
      easing: ReanimatedEasing.inOut(ReanimatedEasing.ease)
    });
  }, [progress, value]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value)
  }));

  return (
    <View style={styles.goalRingWrapper}>
      <View style={[styles.goalRingGlow, { shadowColor: colors[1] }]}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <Defs>
            <SvgLinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor={colors[0]} />
              <Stop offset="100%" stopColor={colors[1]} />
            </SvgLinearGradient>
          </Defs>
          <Circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#EEE9F5" strokeWidth={strokeWidth} />
          <AnimatedCircle
            animatedProps={animatedProps}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={`url(#${gradientId})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            rotation="-90"
            originX={size / 2}
            originY={size / 2}
          />
        </Svg>
        <View style={styles.goalRingCenter}>
          <Text style={styles.goalRingPercent}>{percent}%</Text>
        </View>
      </View>
      <Text style={styles.goalRingLabel}>{label}</Text>
    </View>
  );
}

function buildFlatPath(length: number, width: number, height: number) {
  const count = Math.max(length, 2);
  const points = Array.from({ length: count }, (_, index) => {
    const x = (index / (count - 1)) * width;
    return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${height.toFixed(1)}`;
  });

  return points.join(" ");
}

function buildPoint(value: number, index: number, length: number, maxValue: number, width: number, height: number, topPadding = 8) {
  const horizontalPadding = 14;
  const drawableWidth = Math.max(1, width - horizontalPadding * 2);
  const x = horizontalPadding + (index / Math.max(length - 1, 1)) * drawableWidth;
  const normalized = maxValue > 0 ? value / maxValue : 0;
  const y = height - Math.min(Math.max(normalized, 0), 1) * (height - topPadding - 10) + topPadding;
  return { x, y };
}

function buildSmoothPath(values: number[], maxValue: number, width: number, height: number, topPadding = 8) {
  const chartValues = values.length >= 2 ? values : [0, 0];
  const points = chartValues.map((value, index) => buildPoint(value, index, chartValues.length, maxValue, width, height, topPadding));

  return points.reduce((path, point, index) => {
    if (index === 0) {
      return `M${point.x.toFixed(1)},${point.y.toFixed(1)}`;
    }

    const previous = points[index - 1];
    const controlX = (previous.x + point.x) / 2;
    return `${path} C${controlX.toFixed(1)},${previous.y.toFixed(1)} ${controlX.toFixed(1)},${point.y.toFixed(1)} ${point.x.toFixed(1)},${point.y.toFixed(1)}`;
  }, "");
}

function buildCompactChartLabels(analytics: AnalyticsDashboardData | undefined, t: TFunction) {
  if (!analytics) {
    return [];
  }

  if (analytics.days <= 7) {
    return analytics.series.map((day) => {
      const date = new Date(`${day.date}T00:00:00`);
      return formatTranslatedWeekdayShort(date, t);
    });
  }

  const interval = analytics.days <= 30 ? 5 : 15;
  return analytics.series.map((day, index) => (index % interval === 0 || index === analytics.series.length - 1 ? day.label : ""));
}

function formatTranslatedWeekdayShort(date: Date, t: TFunction) {
  const keys = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const fallback = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const dayIndex = date.getDay();
  return t(`days.short.${keys[dayIndex]}`, { defaultValue: fallback[dayIndex] });
}

function buildDateRangeLabel(analytics?: AnalyticsDashboardData) {
  if (!analytics || analytics.series.length === 0) {
    return "";
  }

  const first = analytics.series[0]?.label ?? "";
  const last = analytics.series[analytics.series.length - 1]?.label ?? "";
  return `${first} - ${last}`;
}

function normalizeChartData(values: number[]) {
  if (values.length === 0 || values.every((value) => value === 0)) {
    return [0, 0, 0, 0, 0, 0, 0];
  }

  return values;
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function toTitleCase(value: string) {
  return value.replace(/\S+/g, (word) => `${word.charAt(0).toLocaleUpperCase()}${word.slice(1).toLocaleLowerCase()}`);
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: progressColors.background
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 118,
    width: "100%",
    maxWidth: 560,
    alignSelf: "center"
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16
  },
  headerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingRight: 12
  },
  backButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 21,
    borderWidth: 1,
    borderColor: progressColors.border,
    backgroundColor: progressColors.cardSoft,
    shadowColor: "#302047",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 3
  },
  backButtonText: {
    display: "none"
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  avatarContainer: {
    width: 42,
    height: 42,
    borderRadius: 21,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.9)",
    backgroundColor: "#FFFFFF",
    shadowColor: progressColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 3
  },
  avatar: {
    width: "100%",
    height: "100%"
  },
  headerTitle: {
    color: progressColors.primary,
    fontFamily: "ManropeBold",
    fontSize: 22,
    fontWeight: "800"
  },
  headerSubtitle: {
    color: progressColors.secondaryText,
    fontFamily: "BeVietnamPro",
    fontSize: 11,
    fontWeight: "500",
    letterSpacing: 0
  },
  notificationButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: progressColors.border,
    backgroundColor: "rgba(255,255,255,0.82)",
    shadowColor: progressColors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 4
  },
  pillsContainer: {
    alignSelf: "center",
    flexDirection: "row",
    padding: 4,
    borderRadius: 999,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: progressColors.border,
    backgroundColor: progressColors.cardSoft,
    marginBottom: 18,
    shadowColor: progressColors.primary,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 26,
    elevation: 5
  },
  pill: {
    minWidth: 94,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 9,
    borderRadius: 999
  },
  pillActive: {
    backgroundColor: progressColors.accent
  },
  pillText: {
    color: progressColors.secondaryText,
    fontFamily: "BeVietnamProBold",
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.5
  },
  pillTextActive: {
    color: "#ffffff"
  },
  noticeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.16)",
    backgroundColor: "#EFE8FF",
    marginBottom: 16,
    shadowColor: progressColors.accent,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4
  },
  noticeText: {
    flex: 1,
    color: progressColors.secondaryText,
    fontFamily: "BeVietnamPro",
    fontSize: 14,
    lineHeight: 20
  },
  loadingCard: {
    minHeight: 110,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: progressColors.border,
    backgroundColor: progressColors.cardSoft,
    shadowColor: progressColors.primary,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 5
  },
  statsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 18
  },
  statCard: {
    minHeight: 126,
    padding: 14,
    borderRadius: 22,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: progressColors.border,
    backgroundColor: progressColors.cardSoft,
    shadowColor: progressColors.primary,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 4
  },
  statCardHeader: {
    minHeight: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6
  },
  statCardLabel: {
    color: progressColors.secondaryText,
    fontFamily: "BeVietnamProBold",
    fontSize: 9,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.4
  },
  educationLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 5
  },
  statEducationRow: {
    marginTop: 8
  },
  statCardValue: {
    marginTop: 4,
    fontFamily: "ManropeExtraBold",
    fontSize: 20,
    fontWeight: "900"
  },
  statCardSubtext: {
    marginTop: 2,
    color: progressColors.mutedText,
    fontFamily: "BeVietnamPro",
    fontSize: 10,
    fontWeight: "600"
  },
  statChange: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 999
  },
  statChangePositive: {
    backgroundColor: "#E7F7F1"
  },
  statChangeNegative: {
    backgroundColor: "#FDE8E8"
  },
  statChangeText: {
    fontFamily: "BeVietnamProBold",
    fontSize: 10,
    fontWeight: "900"
  },
  statChangeTextPositive: {
    color: progressColors.success
  },
  statChangeTextNegative: {
    color: progressColors.danger
  },
  chartMotionWrap: {
    width: "100%"
  },
  chartCard: {
    width: "100%",
    padding: 16,
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: progressColors.border,
    backgroundColor: progressColors.cardSoft,
    marginBottom: 16,
    shadowColor: progressColors.primary,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.08,
    shadowRadius: 28,
    elevation: 5
  },
  chartHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16
  },
  chartTitle: {
    flexShrink: 1,
    color: progressColors.primary,
    fontFamily: "ManropeBold",
    fontSize: 18,
    fontWeight: "900"
  },
  chartDateRange: {
    maxWidth: "48%",
    color: progressColors.secondaryText,
    fontFamily: "BeVietnamProBold",
    fontSize: 12,
    fontWeight: "700",
    textAlign: "right"
  },
  chartCanvas: {
    minHeight: 168,
    justifyContent: "flex-end"
  },
  chartsRow: {
    gap: 16,
    marginBottom: 16
  },
  calorieChartCard: {
    width: "100%",
    padding: 16,
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: progressColors.border,
    backgroundColor: progressColors.cardSoft,
    shadowColor: progressColors.primary,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.08,
    shadowRadius: 28,
    elevation: 5
  },
  calorieSvgChart: {
    marginTop: 8,
    alignSelf: "center",
    overflow: "visible"
  },
  calorieLegend: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    width: "100%",
    paddingHorizontal: 12,
    marginTop: 2,
    marginBottom: 8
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
    color: progressColors.secondaryText,
    fontFamily: "BeVietnamProBold",
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 0.4
  },
  goalCard: {
    padding: 16,
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: progressColors.border,
    backgroundColor: progressColors.cardSoft,
    shadowColor: progressColors.primary,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.08,
    shadowRadius: 28,
    elevation: 5
  },
  goalRings: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    gap: 10,
    marginTop: 16
  },
  goalRingWrapper: {
    alignItems: "center",
    gap: 8
  },
  goalRingGlow: {
    width: 78,
    height: 78,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 39,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 5
  },
  goalRingCenter: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center"
  },
  goalRingPercent: {
    color: progressColors.primary,
    fontFamily: "ManropeExtraBold",
    fontSize: 16,
    fontWeight: "900"
  },
  goalRingLabel: {
    color: progressColors.secondaryText,
    fontFamily: "BeVietnamProBold",
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 0.5
  },
  insightCard: {
    padding: 16,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.5)",
    marginBottom: 16,
    shadowColor: progressColors.purple,
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.18,
    shadowRadius: 30,
    elevation: 7
  },
  insightHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14
  },
  insightTitle: {
    color: "#FFFFFF",
    fontFamily: "ManropeBold",
    fontSize: 18,
    fontWeight: "900"
  },
  insightRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.16)",
    marginTop: 8
  },
  insightNumber: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: "rgba(26,26,46,0.22)"
  },
  insightNumberWarm: {
    backgroundColor: "rgba(255,255,255,0.18)"
  },
  insightNumberCool: {
    backgroundColor: "rgba(255,255,255,0.18)"
  },
  insightNumberText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "900"
  },
  insightText: {
    flex: 1,
    color: "rgba(255,255,255,0.9)",
    fontFamily: "BeVietnamPro",
    fontSize: 14,
    lineHeight: 20
  },
  exportButton: {
    width: 218,
    height: 46,
    alignSelf: "center",
    overflow: "hidden",
    borderRadius: 15,
    shadowColor: progressColors.accent,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.24,
    shadowRadius: 18,
    elevation: 8
  },
  exportGradient: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  exportText: {
    color: "#ffffff",
    fontFamily: "BeVietnamProBold",
    fontSize: 14,
    fontWeight: "800"
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.98 }]
  },
  bottomSpacer: {
    height: 20
  },
  loadingState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 24
  },
  loadingText: {
    color: progressColors.secondaryText,
    fontFamily: "BeVietnamProBold",
    fontSize: 14
  }
});
