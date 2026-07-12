import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useCallback, useMemo, useState } from "react";
import { BarChart, LineChart } from "react-native-chart-kit";
import { CalendarRange, Dumbbell, FileDown, Flame, Footprints, Target, TrendingUp, Utensils } from "lucide-react-native";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { AppScreen, Card, MetricCard, PrimaryButton, ProgressRing, SectionHeader, TopBar } from "../components";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import {
  exportAnalyticsReport,
  loadAnalyticsDashboard,
  type AnalyticsDashboardData,
  type AnalyticsRange
} from "../services/AnalyticsService";
import { theme } from "../theme";

const ranges: Array<{ id: AnalyticsRange; label: string }> = [
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "quarter", label: "Quarter" }
];

export function ProgressScreen() {
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const { profile } = useProfile();
  const { width } = useWindowDimensions();
  const [range, setRange] = useState<AnalyticsRange>("week");
  const [analytics, setAnalytics] = useState<AnalyticsDashboardData>();
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState<string | undefined>();

  const screenWidth = Math.max(320, width - theme.spacing.containerPadding * 2);
  const chartWidth = Math.max(screenWidth - theme.spacing.md * 2, (analytics?.series.length ?? 7) * 34);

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
      setNotice(getErrorMessage(error, "Could not load progress analytics."));
    } finally {
      setLoading(false);
    }
  }, [profile, range, user]);

  useFocusEffect(
    useCallback(() => {
      void loadAnalytics();
    }, [loadAnalytics])
  );

  const chartConfig = useMemo(
    () => ({
      backgroundGradientFrom: theme.colors.surfaceContainerLowest,
      backgroundGradientTo: theme.colors.surfaceContainerLowest,
      decimalPlaces: 0,
      color: (opacity = 1) => `rgba(0, 107, 95, ${opacity})`,
      labelColor: (opacity = 1) => `rgba(60, 74, 70, ${opacity})`,
      propsForBackgroundLines: {
        stroke: theme.colors.surfaceContainerHigh
      },
      propsForDots: {
        r: "4",
        strokeWidth: "2",
        stroke: theme.colors.primary
      }
    }),
    []
  );

  const labels = useMemo(() => buildChartLabels(analytics), [analytics]);

  async function handleExport() {
    if (!analytics || exporting) {
      return;
    }

    setExporting(true);
    setNotice(undefined);

    try {
      setNotice(await exportAnalyticsReport(analytics, profile));
    } catch (error) {
      setNotice(getErrorMessage(error, "Could not export progress report."));
    } finally {
      setExporting(false);
    }
  }

  return (
    <AppScreen contentStyle={styles.screen}>
      <TopBar onMenuPress={() => rootNavigation.navigate("ProfileMore")} />

      <Card style={styles.heroCard}>
        <View style={styles.heroHeader}>
          <View style={styles.heroIcon}>
            <TrendingUp color={theme.colors.onPrimary} size={24} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.eyebrow}>Progress Analytics</Text>
            <Text style={styles.title}>Your health trends, connected.</Text>
            <Text style={styles.subtitle}>Steps, nutrition, workouts, and goals in one practical command center.</Text>
          </View>
        </View>

        <View style={styles.toggle}>
          {ranges.map((item) => {
            const selected = item.id === range;

            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() => setRange(item.id)}
                style={[styles.toggleItem, selected && styles.toggleItemActive]}
              >
                <Text style={[styles.toggleText, selected && styles.toggleTextActive]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      {notice ? (
        <Card style={styles.noticeCard}>
          <CalendarRange color={theme.colors.secondary} size={20} />
          <Text style={styles.noticeText}>{notice}</Text>
        </Card>
      ) : null}

      {loading && !analytics ? (
        <Card style={styles.loadingCard}>
          <ActivityIndicator color={theme.colors.primary} />
          <Text style={styles.noticeText}>Loading analytics...</Text>
        </Card>
      ) : null}

      {analytics ? (
        <>
          <View style={styles.metricGrid}>
            <MetricCard
              icon={Footprints}
              label="Total Steps"
              value={formatCompact(analytics.summary.totalSteps)}
              unit={formatChange(analytics.summary.stepChangePercent)}
              style={styles.metricCard}
            />
            <MetricCard
              icon={Flame}
              label="Calories Burned"
              value={formatCompact(analytics.summary.totalCaloriesBurned)}
              unit={formatChange(analytics.summary.calorieChangePercent)}
              color="#f97316"
              style={styles.metricCard}
            />
            <MetricCard
              icon={Dumbbell}
              label="Workouts"
              value={`${analytics.summary.workoutsCompleted}`}
              unit={formatChange(analytics.summary.workoutChangePercent)}
              color={theme.colors.secondary}
              style={styles.metricCard}
            />
          </View>

          <Card style={styles.chartCard}>
            <SectionHeader title="Step Trends" actionLabel={analytics.rangeLabel} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <LineChart
                data={{
                  labels,
                  datasets: [{ data: analytics.series.map((day) => day.steps) }]
                }}
                width={chartWidth}
                height={226}
                yAxisInterval={1}
                chartConfig={chartConfig}
                bezier
                style={styles.chart}
              />
            </ScrollView>
          </Card>

          <Card style={styles.chartCard}>
            <SectionHeader title="Calories Consumed vs Burned" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <LineChart
                data={{
                  labels,
                  datasets: [
                    {
                      data: analytics.series.map((day) => day.caloriesConsumed),
                      color: (opacity = 1) => `rgba(164, 48, 115, ${opacity})`
                    },
                    {
                      data: analytics.series.map((day) => day.caloriesBurned),
                      color: (opacity = 1) => `rgba(0, 107, 95, ${opacity})`
                    }
                  ],
                  legend: ["Consumed", "Burned"]
                }}
                width={chartWidth}
                height={238}
                chartConfig={chartConfig}
                bezier
                style={styles.chart}
              />
            </ScrollView>
          </Card>

          <Card style={styles.chartCard}>
            <SectionHeader title="Workouts Per Day" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <BarChart
                data={{
                  labels,
                  datasets: [{ data: analytics.series.map((day) => day.workouts) }]
                }}
                width={chartWidth}
                height={220}
                yAxisLabel=""
                yAxisSuffix=""
                fromZero
                chartConfig={{
                  ...chartConfig,
                  color: (opacity = 1) => `rgba(0, 88, 190, ${opacity})`
                }}
                style={styles.chart}
              />
            </ScrollView>
          </Card>

          <View style={styles.rings}>
            <Card style={styles.ringCard}>
              <ProgressRing progress={analytics.progress.stepGoalPercent} value={`${Math.round(analytics.progress.stepGoalPercent * 100)}%`} label="steps" size={104} />
              <Text style={styles.ringTitle}>Step Goal</Text>
            </Card>
            <Card style={styles.ringCard}>
              <ProgressRing progress={analytics.progress.calorieGoalPercent} value={`${Math.round(analytics.progress.calorieGoalPercent * 100)}%`} label="fuel" size={104} />
              <Text style={styles.ringTitle}>Calorie Goal</Text>
            </Card>
            <Card style={styles.ringCard}>
              <ProgressRing progress={analytics.progress.workoutGoalPercent} value={`${Math.round(analytics.progress.workoutGoalPercent * 100)}%`} label="move" size={104} />
              <Text style={styles.ringTitle}>Workout Goal</Text>
            </Card>
          </View>

          <Card style={styles.insightCard}>
            <SectionHeader title="Insights" actionLabel="FitAI" />
            {analytics.insights.map((insight, index) => (
              <View key={insight} style={styles.insightRow}>
                <View style={[styles.insightNumber, index === 1 && styles.insightNumberAlt, index === 2 && styles.insightNumberBlue]}>
                  <Text style={styles.insightNumberText}>{index + 1}</Text>
                </View>
                <Text style={styles.insightText}>{insight}</Text>
              </View>
            ))}
          </Card>

          <Card style={styles.exportCard}>
            <View style={styles.exportCopy}>
              <Text style={styles.exportTitle}>Export Progress Report</Text>
              <Text style={styles.exportText}>Generate a weekly, monthly, or quarterly report from your current analytics view.</Text>
            </View>
            <PrimaryButton disabled={exporting} onPress={handleExport} style={styles.exportButton}>
              {exporting ? "Preparing..." : "Export Report"}
            </PrimaryButton>
            <View style={styles.exportHintRow}>
              <FileDown color={theme.colors.primary} size={18} />
              <Text style={styles.exportHint}>Mobile builds generate a PDF. Browser preview downloads a report file for now.</Text>
            </View>
          </Card>
        </>
      ) : null}
    </AppScreen>
  );
}

function buildChartLabels(analytics?: AnalyticsDashboardData) {
  if (!analytics) {
    return [];
  }

  const interval = analytics.days <= 7 ? 1 : analytics.days <= 30 ? 5 : 14;
  return analytics.series.map((day, index) => (index % interval === 0 || index === analytics.series.length - 1 ? day.label : ""));
}

function formatCompact(value: number) {
  if (value >= 1000) {
    return `${Math.round(value / 1000)}k`;
  }

  return `${value}`;
}

function formatChange(value: number) {
  if (value === 0) {
    return "0%";
  }

  return `${value > 0 ? "+" : ""}${value}%`;
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

const styles = StyleSheet.create({
  screen: {
    gap: theme.spacing.lg,
    paddingBottom: 112
  },
  heroCard: {
    gap: theme.spacing.lg,
    borderRadius: theme.radii.xl
  },
  heroHeader: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  heroIcon: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.primary
  },
  heroCopy: {
    flex: 1
  },
  eyebrow: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  title: {
    marginTop: theme.spacing.xs,
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  subtitle: {
    marginTop: theme.spacing.sm,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  toggle: {
    flexDirection: "row",
    padding: theme.spacing.xs,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceContainerLow
  },
  toggleItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 38,
    borderRadius: theme.radii.full
  },
  toggleItemActive: {
    backgroundColor: theme.colors.primary
  },
  toggleText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800"
  },
  toggleTextActive: {
    color: theme.colors.onPrimary
  },
  noticeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    backgroundColor: theme.colors.secondaryFixed
  },
  noticeText: {
    flex: 1,
    color: theme.colors.onSecondaryFixed,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  loadingCard: {
    minHeight: 96,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.md
  },
  metricGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.md
  },
  metricCard: {
    flexGrow: 1,
    flexBasis: "30%",
    minWidth: 148
  },
  chartCard: {
    gap: theme.spacing.md,
    overflow: "hidden"
  },
  chart: {
    borderRadius: theme.radii.lg
  },
  rings: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.md
  },
  ringCard: {
    flexGrow: 1,
    flexBasis: "30%",
    minWidth: 128,
    alignItems: "center",
    gap: theme.spacing.sm
  },
  ringTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  insightCard: {
    gap: theme.spacing.md
  },
  insightRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radii.lg,
    backgroundColor: "#eefaf8"
  },
  insightNumber: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primary
  },
  insightNumberAlt: {
    backgroundColor: theme.colors.tertiary
  },
  insightNumberBlue: {
    backgroundColor: theme.colors.secondary
  },
  insightNumberText: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800"
  },
  insightText: {
    flex: 1,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  exportCard: {
    gap: theme.spacing.md
  },
  exportCopy: {
    gap: theme.spacing.xs
  },
  exportTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  exportText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  exportButton: {
    alignSelf: "stretch"
  },
  exportHintRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  exportHint: {
    flex: 1,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  }
});
