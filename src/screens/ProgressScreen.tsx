import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Bell, CalendarRange, Dumbbell, FileDown, Flame, Footprints, Settings, TrendingUp } from "lucide-react-native";
import type { TFunction } from "i18next";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { Easing as ReanimatedEasing, useAnimatedProps, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Path, Stop, Text as SvgText } from "react-native-svg";
import { useTranslation } from "react-i18next";

import { AppScreen } from "../components";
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
  const { width } = useWindowDimensions();
  const [range, setRange] = useState<AnalyticsRange>("week");
  const [analytics, setAnalytics] = useState<AnalyticsDashboardData>();
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState<string | undefined>();

  const chartWidth = Math.max(310, width - 72);
  const compactChartLabels = useMemo(() => buildCompactChartLabels(analytics, t), [analytics, t]);
  const maxSteps = useMemo(() => Math.max(1, ...(analytics?.series.map((day) => day.steps) ?? [1])), [analytics]);
  const dateRange = useMemo(() => buildDateRangeLabel(analytics), [analytics]);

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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#cebdff" />}
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.avatarContainer}>
              <Image source={{ uri: avatarUrl }} style={styles.avatar} />
            </View>
            <View>
              <Text style={styles.headerTitle}>{t("progress.title")}</Text>
              <Text style={styles.headerSubtitle}>{t("progress.subtitle")}</Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("notifications.title", { defaultValue: "Notifications" })}
              onPress={() => navigation.navigate("Notifications")}
              style={({ pressed }) => [styles.notificationButton, pressed && styles.pressed]}
            >
              <Bell color="#cebdff" size={18} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("settings.title", { defaultValue: "Settings" })}
              onPress={() => navigation.navigate("Settings")}
              style={({ pressed }) => [styles.notificationButton, pressed && styles.pressed]}
            >
              <Settings color="#cebdff" size={18} />
            </Pressable>
          </View>
        </View>

        <BlurView intensity={20} tint="dark" style={styles.pillsContainer}>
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
          <BlurView intensity={18} tint="dark" style={styles.noticeCard}>
            <CalendarRange color="#47d6ff" size={18} />
            <Text style={styles.noticeText}>{notice}</Text>
          </BlurView>
        ) : null}

        {loading && !analytics ? (
          <BlurView intensity={20} tint="dark" style={styles.loadingCard}>
            <ActivityIndicator color="#cebdff" />
            <Text style={styles.noticeText}>{t("common.loading")}</Text>
          </BlurView>
        ) : null}

        {analytics ? (
          <>
            <View style={styles.statsRow}>
              <StatCard
                icon={<Footprints color="#cebdff" size={18} />}
                label={t("progress.totalSteps")}
                value={formatLocalizedNumber(analytics.summary.totalSteps, i18n.language)}
                subtext={t("progress.avg", { steps: formatLocalizedNumber(Math.round(analytics.summary.totalSteps / analytics.days), i18n.language), defaultValue: `Avg: ${Math.round(analytics.summary.totalSteps / analytics.days).toLocaleString()}/day` })}
                change={analytics.summary.stepChangePercent}
                color="#cebdff"
              />
              <StatCard
                icon={<Flame color="#ff6b6b" size={18} />}
                label={t("progress.caloriesBurned")}
                value={formatLocalizedNumber(analytics.summary.totalCaloriesBurned, i18n.language)}
                subtext={t("progress.activeEnergy", { defaultValue: "Active energy" })}
                change={analytics.summary.calorieChangePercent}
                color="#ff6b6b"
              />
              <StatCard
                icon={<Dumbbell color="#47d6ff" size={18} />}
                label={t("progress.workouts", { defaultValue: t("progress.workoutsCompleted") })}
                value={formatLocalizedNumber(analytics.summary.workoutsCompleted, i18n.language)}
                subtext={t("progress.thisWeek", { period: t(`progress.${range}`), defaultValue: `This ${range}` })}
                change={analytics.summary.workoutChangePercent}
                color="#47d6ff"
              />
            </View>

            <BlurView intensity={20} tint="dark" style={styles.chartCard}>
              <View style={styles.chartHeader}>
                <View>
                  <Text style={styles.chartTitle}>{t("progress.stepTrends", { defaultValue: t("progress.stepsTrend") })}</Text>
                </View>
                <Text style={styles.chartDateRange}>{dateRange}</Text>
              </View>
              <AnimatedStepChart values={analytics.series.map((day) => day.steps)} labels={compactChartLabels} maxValue={maxSteps} />
            </BlurView>

            <View style={styles.chartsRow}>
              <BlurView intensity={20} tint="dark" style={styles.calorieChartCard}>
                <View style={styles.chartHeader}>
                  <Text style={styles.chartTitle}>{t("progress.calorieBalance")}</Text>
                  <Text style={styles.chartDateRange}>{dateRange}</Text>
                </View>
                <AnimatedCalorieChart
                  width={chartWidth}
                  consumed={normalizeChartData(analytics.series.map((day) => day.caloriesConsumed))}
                  burned={normalizeChartData(analytics.series.map((day) => day.caloriesBurned))}
                  labels={compactChartLabels}
                />
              </BlurView>

              <BlurView intensity={20} tint="dark" style={styles.goalCard}>
                <Text style={styles.chartTitle}>{t("progress.goalProgress", { defaultValue: "Goal Progress" })}</Text>
                <View style={styles.goalRings}>
                  <GoalRing label={t("progress.stepsGoal", { defaultValue: t("today.steps") })} value={analytics.progress.stepGoalPercent} colors={["#00f5a0", "#47d6ff"]} gradientId="stepsGoalGradient" />
                  <GoalRing label={t("progress.caloriesGoal", { defaultValue: t("today.calories") })} value={analytics.progress.calorieGoalPercent} colors={["#ff6b6b", "#ff8e53"]} gradientId="calorieGoalGradient" />
                  <GoalRing label={t("progress.workoutsGoal", { defaultValue: t("progress.workoutsCompleted") })} value={analytics.progress.workoutGoalPercent} colors={["#6c3ce1", "#cebdff"]} gradientId="workoutGoalGradient" />
                </View>
              </BlurView>
            </View>

            <BlurView intensity={20} tint="dark" style={styles.insightCard}>
              <View style={styles.insightHeader}>
                <TrendingUp color="#cebdff" size={20} />
                <Text style={styles.chartTitle}>{t("progress.insights", { defaultValue: "FitAI Insights" })}</Text>
              </View>
              {analytics.insights.map((insight, index) => (
                <View key={insight} style={styles.insightRow}>
                  <View style={[styles.insightNumber, index === 1 && styles.insightNumberWarm, index === 2 && styles.insightNumberCool]}>
                    <Text style={styles.insightNumberText}>{formatLocalizedNumber(index + 1, i18n.language)}</Text>
                  </View>
                  <Text style={styles.insightText}>{insight}</Text>
                </View>
              ))}
            </BlurView>

            <Pressable accessibilityRole="button" disabled={exporting} onPress={handleExport} style={({ pressed }) => [styles.exportButton, pressed && styles.pressed]}>
              <LinearGradient colors={["#6c3ce1", "#4a00e0"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.exportGradient}>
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
  icon,
  label,
  value,
  subtext,
  change,
  color
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  subtext: string;
  change: number;
  color: string;
}) {
  const { t, i18n } = useTranslation();
  const isPositive = change >= 0;

  return (
    <BlurView intensity={20} tint="dark" style={styles.statCard}>
      <View style={styles.statCardHeader}>
        {icon}
        <View style={[styles.statChange, isPositive ? styles.statChangePositive : styles.statChangeNegative]}>
          <Text style={[styles.statChangeText, isPositive ? styles.statChangeTextPositive : styles.statChangeTextNegative]}>
            {isPositive ? t("progress.up") : t("progress.down")} {formatLocalizedNumber(Math.abs(change), i18n.language)}%
          </Text>
        </View>
      </View>
      <Text style={styles.statCardLabel}>{label}</Text>
      <Text style={[styles.statCardValue, { color }]} numberOfLines={1} adjustsFontSizeToFit>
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
            <Stop offset="0%" stopColor="#cebdff" stopOpacity={0.48} />
            <Stop offset="58%" stopColor="#6c3ce1" stopOpacity={0.16} />
            <Stop offset="100%" stopColor="#6c3ce1" stopOpacity={0} />
          </SvgLinearGradient>
          <SvgLinearGradient id="stepStrokeGradient" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor="#8f65ff" />
            <Stop offset="50%" stopColor="#cebdff" />
            <Stop offset="100%" stopColor="#cebdff" />
          </SvgLinearGradient>
        </Defs>
        {[34, 66, 98, 130].map((y) => (
          <Path key={y} d={`M0,${y} H400`} stroke="rgba(255,255,255,0.045)" strokeWidth={1} />
        ))}
        <AnimatedPath animatedProps={animatedAreaProps} fill="url(#stepAreaGradient)" />
        <AnimatedPath animatedProps={animatedLineProps} d={linePath} fill="none" stroke="url(#stepStrokeGradient)" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={520} />
        {chartValues.map((value, index) => {
          const point = buildPoint(value, index, chartValues.length, maxValue, 400, 118, 18);
          return <Circle key={`step-dot-${index}`} cx={point.x} cy={point.y} r={3.2} fill="#cebdff" opacity={0.72} />;
        })}
        {labels.map((label, index) => (
          <SvgText key={`${label}-${index}`} x={(index / Math.max(labels.length - 1, 1)) * 400} y={156} fill="rgba(255,255,255,0.36)" fontSize={10} fontWeight="700" textAnchor="middle">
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
            <Stop offset="0%" stopColor="#47d6ff" />
            <Stop offset="100%" stopColor="#00f5a0" />
          </SvgLinearGradient>
          <SvgLinearGradient id="burnedStrokeGradient" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor="#ff6b6b" />
            <Stop offset="100%" stopColor="#ff8e53" />
          </SvgLinearGradient>
          <SvgLinearGradient id="consumedAreaGradient" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#47d6ff" stopOpacity={0.34} />
            <Stop offset="60%" stopColor="#00f5a0" stopOpacity={0.11} />
            <Stop offset="100%" stopColor="#00f5a0" stopOpacity={0} />
          </SvgLinearGradient>
          <SvgLinearGradient id="burnedAreaGradient" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#ff6b6b" stopOpacity={0.28} />
            <Stop offset="70%" stopColor="#ff8e53" stopOpacity={0.09} />
            <Stop offset="100%" stopColor="#ff8e53" stopOpacity={0} />
          </SvgLinearGradient>
        </Defs>
        {[32, 64, 96, 128].map((y) => (
          <Path key={y} d={`M0,${y} H400`} stroke="rgba(255,255,255,0.04)" strokeWidth={1} />
        ))}
        <AnimatedPath animatedProps={consumedAreaProps} fill="url(#consumedAreaGradient)" />
        <AnimatedPath animatedProps={burnedAreaProps} fill="url(#burnedAreaGradient)" />
        <AnimatedPath d={consumedPath} fill="none" stroke="#47d6ff" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" opacity={0.12} />
        <AnimatedPath d={burnedPath} fill="none" stroke="#ff6b6b" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" opacity={0.1} />
        <AnimatedPath animatedProps={consumedProps} d={consumedPath} fill="none" stroke="url(#consumedStrokeGradient)" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={560} />
        <AnimatedPath animatedProps={burnedProps} d={burnedPath} fill="none" stroke="url(#burnedStrokeGradient)" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="7 7" />
        {consumed.map((value, index) => {
          const point = buildPoint(value, index, consumed.length, maxValue, 400, 104, 20);
          return (
            <Circle key={`consumed-dot-${index}`} cx={point.x} cy={point.y} r={index === consumed.length - 1 ? 4 : 2.6} fill="#47d6ff" stroke="rgba(10,10,26,0.92)" strokeWidth={1.6} />
          );
        })}
        {burned.map((value, index) => {
          const point = buildPoint(value, index, burned.length, maxValue, 400, 104, 20);
          return (
            <Circle key={`burned-dot-${index}`} cx={point.x} cy={point.y} r={index === burned.length - 1 ? 4 : 2.6} fill="#ff6b6b" stroke="rgba(10,10,26,0.92)" strokeWidth={1.6} />
          );
        })}
        {labels.map((label, index) => (
          <SvgText key={`${label}-${index}`} x={(index / Math.max(labels.length - 1, 1)) * 400} y={148} fill="rgba(255,255,255,0.36)" fontSize={10} fontWeight="700" textAnchor="middle">
            {label || " "}
          </SvgText>
        ))}
      </Svg>
      <View style={styles.calorieLegend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: "#47d6ff" }]} />
          <Text style={styles.legendText}>{t("today.consumed", { defaultValue: "Consumed" })}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: "#ff6b6b" }]} />
          <Text style={styles.legendText}>{t("today.burned", { defaultValue: "Burned" })}</Text>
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
          <Circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={strokeWidth} />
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
  const x = (index / Math.max(length - 1, 1)) * width;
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0a0a1a"
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 118
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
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
    borderColor: "rgba(255,255,255,0.2)"
  },
  avatar: {
    width: "100%",
    height: "100%"
  },
  headerTitle: {
    color: "#cebdff",
    fontSize: 25,
    fontWeight: "700"
  },
  headerSubtitle: {
    color: "rgba(203,195,215,0.72)",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5
  },
  notificationButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 21,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  pillsContainer: {
    alignSelf: "center",
    flexDirection: "row",
    padding: 4,
    borderRadius: 999,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.05)",
    marginBottom: 16
  },
  pill: {
    minWidth: 94,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 9,
    borderRadius: 999
  },
  pillActive: {
    backgroundColor: "#6c3ce1"
  },
  pillText: {
    color: "#cbc3d7",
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
    borderColor: "rgba(71,214,255,0.18)",
    backgroundColor: "rgba(71,214,255,0.08)",
    marginBottom: 16
  },
  noticeText: {
    flex: 1,
    color: "#cbc3d7",
    fontSize: 14,
    lineHeight: 20
  },
  loadingCard: {
    minHeight: 110,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16
  },
  statCard: {
    flex: 1,
    minHeight: 118,
    padding: 12,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  statCardHeader: {
    minHeight: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6
  },
  statCardLabel: {
    marginTop: 8,
    color: "rgba(255,255,255,0.52)",
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.4
  },
  statCardValue: {
    marginTop: 4,
    fontSize: 22,
    fontWeight: "800"
  },
  statCardSubtext: {
    marginTop: 2,
    color: "rgba(255,255,255,0.42)",
    fontSize: 10,
    fontWeight: "600"
  },
  statChange: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 999
  },
  statChangePositive: {
    backgroundColor: "rgba(71,214,255,0.12)"
  },
  statChangeNegative: {
    backgroundColor: "rgba(255,107,107,0.12)"
  },
  statChangeText: {
    fontSize: 9,
    fontWeight: "900"
  },
  statChangeTextPositive: {
    color: "#47d6ff"
  },
  statChangeTextNegative: {
    color: "#ff6b6b"
  },
  chartCard: {
    padding: 16,
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.05)",
    marginBottom: 16
  },
  chartHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16
  },
  chartTitle: {
    color: "#e7e0ee",
    fontSize: 18,
    fontWeight: "800"
  },
  chartDateRange: {
    maxWidth: "48%",
    color: "rgba(255,255,255,0.38)",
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
    padding: 16,
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  calorieSvgChart: {
    marginTop: 8,
    alignSelf: "center",
    overflow: "hidden"
  },
  calorieLegend: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginTop: -8,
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
    color: "rgba(255,255,255,0.54)",
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 0.4
  },
  goalCard: {
    padding: 16,
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.05)"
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
    shadowOpacity: 0.42,
    shadowRadius: 16,
    elevation: 8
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
    color: "#e7e0ee",
    fontSize: 16,
    fontWeight: "900"
  },
  goalRingLabel: {
    color: "rgba(255,255,255,0.46)",
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 0.5
  },
  insightCard: {
    padding: 16,
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.05)",
    marginBottom: 16
  },
  insightHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14
  },
  insightRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.05)",
    marginTop: 8
  },
  insightNumber: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: "#6c3ce1"
  },
  insightNumberWarm: {
    backgroundColor: "#ff6b6b"
  },
  insightNumberCool: {
    backgroundColor: "#47d6ff"
  },
  insightNumberText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "900"
  },
  insightText: {
    flex: 1,
    color: "#cbc3d7",
    fontSize: 14,
    lineHeight: 20
  },
  exportButton: {
    height: 56,
    overflow: "hidden",
    borderRadius: 14,
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.36,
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
    fontSize: 18,
    fontWeight: "800"
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.98 }]
  },
  bottomSpacer: {
    height: 20
  }
});
