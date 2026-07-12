import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useCallback, useMemo, useState } from "react";
import { Dumbbell, Footprints, Target } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { AppScreen, Card, MetricCard, ProgressRing, SectionHeader, TopBar } from "../components";
import { loadHealthProgressSeries, type HealthProgressSeries } from "../data/healthSync";
import { progressSeries } from "../data/mockHealth";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

export function ProgressScreen() {
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [healthSeries, setHealthSeries] = useState<HealthProgressSeries>(progressSeries);
  const maxSteps = Math.max(...healthSeries.steps);
  const maxCalories = Math.max(...healthSeries.caloriesIn, ...healthSeries.caloriesOut);
  const totalSteps = healthSeries.steps.reduce((sum, value) => sum + value, 0);
  const totalWorkouts = healthSeries.workouts.reduce((sum, value) => sum + value, 0);
  const stepGoalProgress = useMemo(() => Math.min(totalSteps / 70000, 1), [totalSteps]);
  const energyGoalProgress = useMemo(() => {
    const totalCaloriesIn = healthSeries.caloriesIn.reduce((sum, value) => sum + value, 0);
    const weeklyTarget = 14000;
    return Math.min(totalCaloriesIn / weeklyTarget, 1);
  }, [healthSeries.caloriesIn]);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      void loadHealthProgressSeries().then((nextSeries) => {
        if (active) {
          setHealthSeries(nextSeries);
        }
      });

      return () => {
        active = false;
      };
    }, [])
  );

  return (
    <AppScreen contentStyle={styles.screen}>
      <TopBar onMenuPress={() => rootNavigation.navigate("ProfileMore")} />

      <Card style={styles.heroCard}>
        <View>
          <Text style={styles.eyebrow}>Progress Analytics</Text>
          <Text style={styles.title}>Weekly performance</Text>
          <Text style={styles.subtitle}>
            Health trends combine preview sync, food logs, and workouts while native device sync is being prepared.
          </Text>
        </View>
        <View style={styles.toggle}>
          {["Weekly", "Monthly", "Quarterly"].map((label, index) => (
            <Pressable key={label} style={[styles.toggleItem, index === 0 && styles.toggleItemActive]}>
              <Text style={[styles.toggleText, index === 0 && styles.toggleTextActive]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </Card>

      <View style={styles.metricGrid}>
        <MetricCard icon={Footprints} label="Steps" value={`${Math.round(totalSteps / 1000)}k`} unit="week" style={styles.metricCard} />
        <MetricCard icon={Dumbbell} label="Workouts" value={`${totalWorkouts}`} unit="done" color={theme.colors.secondary} style={styles.metricCard} />
      </View>

      <Card style={styles.chartCard}>
        <SectionHeader title="Step Trends" actionLabel="7 days" />
        <View style={styles.barChart}>
          {healthSeries.steps.map((value, index) => (
            <View key={`${healthSeries.labels[index]}-${index}`} style={styles.barColumn}>
              <View style={styles.barTrack}>
                <View style={[styles.stepBar, { height: `${(value / maxSteps) * 100}%` }]} />
              </View>
              <Text style={styles.barLabel}>{healthSeries.labels[index]}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Card style={styles.chartCard}>
        <SectionHeader title="Calories In vs Out" />
        <View style={styles.calorieRows}>
          {healthSeries.labels.map((label, index) => (
            <View key={label} style={styles.calorieRow}>
              <Text style={styles.dayLabel}>{label}</Text>
              <View style={styles.calorieTrack}>
                <View style={[styles.calorieIn, { width: `${(healthSeries.caloriesIn[index] / maxCalories) * 100}%` }]} />
                <View style={[styles.calorieOut, { width: `${(healthSeries.caloriesOut[index] / maxCalories) * 100}%` }]} />
              </View>
            </View>
          ))}
        </View>
        <View style={styles.legend}>
          <LegendDot color={theme.colors.tertiary} label="Consumed" />
          <LegendDot color={theme.colors.primary} label="Burned" />
        </View>
      </Card>

      <View style={styles.rings}>
        <Card style={styles.ringCard}>
          <ProgressRing progress={stepGoalProgress} value={`${Math.round(stepGoalProgress * 100)}%`} label="steps" size={118} />
          <Text style={styles.ringTitle}>Step Goal</Text>
        </Card>
        <Card style={styles.ringCard}>
          <ProgressRing progress={energyGoalProgress} value={`${Math.round(energyGoalProgress * 100)}%`} label="fuel" size={118} />
          <Text style={styles.ringTitle}>Energy Goal</Text>
        </Card>
      </View>

      <Card style={styles.insightCard}>
        <Target color={theme.colors.primary} size={22} />
        <View style={styles.insightCopy}>
          <Text style={styles.insightTitle}>AI-style summary</Text>
          <Text style={styles.insightText}>
            You walked {totalSteps.toLocaleString()} steps this week and completed {totalWorkouts} workouts.
            Keep the next two days steady to finish above goal.
          </Text>
        </View>
      </Card>

      <Card>
        <SectionHeader title="Workout Completion" />
        <View style={styles.workoutDots}>
          {healthSeries.workouts.map((count, index) => (
            <View key={`${healthSeries.labels[index]}-workout`} style={styles.workoutDay}>
              <View style={[styles.workoutDot, count > 0 && styles.workoutDotActive]}>
                {count > 1 ? <Text style={styles.workoutCount}>{count}</Text> : null}
              </View>
              <Text style={styles.barLabel}>{healthSeries.labels[index]}</Text>
            </View>
          ))}
        </View>
      </Card>
    </AppScreen>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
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
  eyebrow: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  title: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineLgMobile.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineLgMobile.lineHeight
  },
  subtitle: {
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
    paddingVertical: theme.spacing.sm,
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
  metricGrid: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  metricCard: {
    flex: 1
  },
  chartCard: {
    gap: theme.spacing.md
  },
  barChart: {
    height: 180,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: theme.spacing.sm
  },
  barColumn: {
    flex: 1,
    alignItems: "center",
    gap: theme.spacing.sm
  },
  barTrack: {
    width: "100%",
    height: 142,
    justifyContent: "flex-end",
    overflow: "hidden",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceContainerLow
  },
  stepBar: {
    width: "100%",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primaryContainer
  },
  barLabel: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800"
  },
  calorieRows: {
    gap: theme.spacing.sm
  },
  calorieRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  dayLabel: {
    width: 18,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800"
  },
  calorieTrack: {
    flex: 1,
    gap: 3
  },
  calorieIn: {
    height: 7,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.tertiary
  },
  calorieOut: {
    height: 7,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primary
  },
  legend: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.xs
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: theme.radii.full
  },
  legendText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "700"
  },
  rings: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  ringCard: {
    flex: 1,
    alignItems: "center",
    gap: theme.spacing.sm
  },
  ringTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800"
  },
  insightCard: {
    flexDirection: "row",
    gap: theme.spacing.md,
    backgroundColor: "#eefaf8"
  },
  insightCopy: {
    flex: 1
  },
  insightTitle: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800"
  },
  insightText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  workoutDots: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: theme.spacing.md
  },
  workoutDay: {
    alignItems: "center",
    gap: theme.spacing.sm
  },
  workoutDot: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceContainerLow
  },
  workoutDotActive: {
    backgroundColor: theme.colors.primary
  },
  workoutCount: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800"
  }
});
