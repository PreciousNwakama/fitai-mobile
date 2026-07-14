import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Bot, CalendarRange, CircleUserRound, Dumbbell, FileDown, Flame, Footprints, TrendingUp } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { LineChart } from "react-native-chart-kit";
import { useTranslation } from "react-i18next";

import { AppScreen, ProgressRing } from "../components";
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
  const chartLabels = useMemo(() => buildChartLabels(analytics), [analytics]);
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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("profile.openProfileMore")}
            onPress={() => navigation.navigate("ProfileMore")}
            style={({ pressed }) => [styles.notificationButton, pressed && styles.pressed]}
          >
            <CircleUserRound color="#cebdff" size={19} />
          </Pressable>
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
                  <Text style={styles.chartRange}>{dateRange}</Text>
                </View>
                <View style={styles.chartBadge}>
                  <Text style={styles.chartBadgeText}>{analytics.rangeLabel}</Text>
                </View>
              </View>
              <View style={styles.stepBars}>
                {analytics.series.map((day, index) => (
                  <View key={`${day.date}-${index}`} style={styles.stepBarWrapper}>
                    <View style={styles.stepBarTrack}>
                      <LinearGradient
                        colors={["#cebdff", "#6c3ce1"]}
                        style={[styles.stepBarFill, { height: `${Math.max(6, (day.steps / maxSteps) * 100)}%` }]}
                      />
                    </View>
                    <Text style={styles.stepBarLabel}>{chartLabels[index] || " "}</Text>
                  </View>
                ))}
              </View>
            </BlurView>

            <View style={styles.chartsRow}>
              <BlurView intensity={20} tint="dark" style={styles.calorieChartCard}>
                <Text style={styles.chartTitle}>{t("progress.calorieBalance")}</Text>
                <LineChart
                  data={{
                    labels: chartLabels,
                    datasets: [
                      {
                        data: normalizeChartData(analytics.series.map((day) => day.caloriesConsumed)),
                        color: (opacity = 1) => `rgba(255, 107, 107, ${opacity})`
                      },
                      {
                        data: normalizeChartData(analytics.series.map((day) => day.caloriesBurned)),
                        color: (opacity = 1) => `rgba(71, 214, 255, ${opacity})`
                      }
                    ],
                    legend: [t("progress.consumed", { defaultValue: t("today.consumed") }), t("progress.burned", { defaultValue: t("today.burned") })]
                  }}
                  width={chartWidth}
                  height={210}
                  chartConfig={chartConfig}
                  bezier
                  withInnerLines={false}
                  withOuterLines={false}
                  style={styles.lineChart}
                />
              </BlurView>

              <BlurView intensity={20} tint="dark" style={styles.goalCard}>
                <Text style={styles.chartTitle}>{t("progress.goalProgress", { defaultValue: "Goal Progress" })}</Text>
                <View style={styles.goalRings}>
                  <GoalRing label={t("progress.stepsGoal", { defaultValue: t("today.steps") })} value={analytics.progress.stepGoalPercent} color="#47d6ff" />
                  <GoalRing label={t("progress.caloriesGoal", { defaultValue: t("today.calories") })} value={analytics.progress.calorieGoalPercent} color="#ff6b6b" />
                  <GoalRing label={t("progress.workoutsGoal", { defaultValue: t("progress.workoutsCompleted") })} value={analytics.progress.workoutGoalPercent} color="#cebdff" />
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

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("chat.coach")}
        onPress={() => navigation.navigate("AICoachChat")}
        style={({ pressed }) => [styles.aiOrb, pressed && styles.pressed]}
      >
        <BlurView intensity={30} tint="dark" style={styles.aiOrbBlur}>
          <Bot color="#cebdff" size={25} />
        </BlurView>
      </Pressable>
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

function GoalRing({ label, value }: { label: string; value: number; color: string }) {
  const percent = Math.round(value * 100);

  return (
    <View style={styles.goalRingWrapper}>
      <ProgressRing progress={value} value={`${percent}%`} label="" size={72} strokeWidth={7} />
      <Text style={styles.goalRingLabel}>{label}</Text>
    </View>
  );
}

function buildChartLabels(analytics?: AnalyticsDashboardData) {
  if (!analytics) {
    return [];
  }

  const interval = analytics.days <= 7 ? 1 : analytics.days <= 30 ? 5 : 15;
  return analytics.series.map((day, index) => (index % interval === 0 || index === analytics.series.length - 1 ? day.label.slice(0, 3) : ""));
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

const chartConfig = {
  backgroundGradientFrom: "rgba(255,255,255,0)",
  backgroundGradientTo: "rgba(255,255,255,0)",
  backgroundGradientFromOpacity: 0,
  backgroundGradientToOpacity: 0,
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(206, 189, 255, ${opacity})`,
  labelColor: (opacity = 1) => `rgba(203, 195, 215, ${opacity})`,
  propsForDots: {
    r: "4",
    strokeWidth: "2",
    stroke: "#cebdff"
  }
};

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
  chartRange: {
    color: "rgba(255,255,255,0.38)",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 2
  },
  chartBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "rgba(108,60,225,0.18)",
    borderWidth: 1,
    borderColor: "rgba(206,189,255,0.22)"
  },
  chartBadgeText: {
    color: "#cebdff",
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  stepBars: {
    height: 136,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 4
  },
  stepBarWrapper: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "flex-end"
  },
  stepBarTrack: {
    width: "70%",
    maxWidth: 24,
    minWidth: 8,
    height: 112,
    justifyContent: "flex-end",
    overflow: "hidden",
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.06)"
  },
  stepBarFill: {
    width: "100%",
    borderRadius: 8
  },
  stepBarLabel: {
    minHeight: 14,
    marginTop: 6,
    color: "rgba(255,255,255,0.38)",
    fontSize: 9,
    fontWeight: "800"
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
  lineChart: {
    marginTop: 8,
    marginLeft: -18,
    borderRadius: 16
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
  aiOrb: {
    position: "absolute",
    right: 24,
    bottom: 100,
    zIndex: 60
  },
  aiOrbBlur: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(108,60,225,0.36)",
    backgroundColor: "rgba(255,255,255,0.1)"
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.98 }]
  },
  bottomSpacer: {
    height: 20
  }
});
