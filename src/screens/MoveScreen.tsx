import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { CalendarClock, CheckCircle2, Clock3, Dumbbell, Flame, Play, SlidersHorizontal } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { AppScreen, Card, ListRow, MetricCard, PrimaryButton, SectionHeader, TopBar } from "../components";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import {
  getGoalLabel,
  getRecommendedWorkout,
  getWorkoutHistory,
  getWorkoutsByGoal,
  type WorkoutGoal,
  type WorkoutLog,
  type WorkoutRoutine
} from "../services/WorkoutService";
import { theme } from "../theme";

const filters: Array<WorkoutGoal | "all"> = ["all", "lose_fat", "build_muscle", "improve_endurance"];

export function MoveScreen() {
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, isConfigured } = useAuth();
  const { profile } = useProfile();
  const [selectedFilter, setSelectedFilter] = useState<WorkoutGoal | "all">("all");
  const [history, setHistory] = useState<WorkoutLog[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const recommended = useMemo(() => getRecommendedWorkout(profile.fitnessGoal ?? profile.goal), [profile.fitnessGoal, profile.goal]);
  const routines = useMemo(() => getWorkoutsByGoal(selectedFilter), [selectedFilter]);
  const weekMinutes = history.slice(0, 7).reduce((total, workout) => total + (workout.durationMinutes ?? 0), 0);

  const refreshHistory = useCallback(async () => {
    if (!user || !isConfigured) {
      setHistory([]);
      return;
    }

    setLoadingHistory(true);
    setError(undefined);

    try {
      setHistory(await getWorkoutHistory(user.id, 20));
    } catch (historyError) {
      setError(historyError instanceof Error ? historyError.message : "Could not load workout history.");
    } finally {
      setLoadingHistory(false);
    }
  }, [isConfigured, user]);

  useFocusEffect(
    useCallback(() => {
      void refreshHistory();
    }, [refreshHistory])
  );

  function openRoutine(routine: WorkoutRoutine) {
    rootNavigation.navigate("WorkoutDetail", { routineId: routine.id });
  }

  function startRoutine(routine: WorkoutRoutine) {
    rootNavigation.navigate("ActiveWorkout", { routineId: routine.id });
  }

  return (
    <AppScreen contentStyle={styles.screen}>
      <TopBar onMenuPress={() => rootNavigation.navigate("ProfileMore")} />

      <Card style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={styles.heroIcon}>
            <Dumbbell color={theme.colors.onPrimary} size={28} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.eyebrow}>Move & Workouts</Text>
            <Text style={styles.title}>Train for your goal.</Text>
            <Text style={styles.subtitle}>Guided routines, rest timing, workout logging, and history in one place.</Text>
          </View>
        </View>
        <View style={styles.metricGrid}>
          <MetricCard icon={Flame} label="Library" value={`${routines.length}`} unit="routines" color="#f97316" style={styles.metricCard} />
          <MetricCard icon={Clock3} label="Recent" value={`${weekMinutes}`} unit="min" color={theme.colors.secondary} style={styles.metricCard} />
        </View>
      </Card>

      {error ? (
        <Card style={styles.errorCard}>
          <Text style={styles.errorText}>{error}</Text>
        </Card>
      ) : null}

      <View style={styles.section}>
        <SectionHeader title="Recommended" actionLabel={getGoalLabel(recommended.goal)} />
        <FeaturedRoutineCard routine={recommended} onOpen={() => openRoutine(recommended)} onStart={() => startRoutine(recommended)} />
      </View>

      <Card style={styles.filterCard}>
        <View style={styles.filterHeader}>
          <SlidersHorizontal color={theme.colors.primary} size={20} />
          <Text style={styles.filterTitle}>Filter by goal</Text>
        </View>
        <View style={styles.filterTabs}>
          {filters.map((filter) => (
            <Pressable
              accessibilityRole="button"
              key={filter}
              onPress={() => setSelectedFilter(filter)}
              style={({ pressed }) => [styles.filterChip, selectedFilter === filter && styles.filterChipActive, pressed && styles.pressed]}
            >
              <Text style={[styles.filterText, selectedFilter === filter && styles.filterTextActive]}>{getGoalLabel(filter)}</Text>
            </Pressable>
          ))}
        </View>
      </Card>

      <View style={styles.section}>
        <SectionHeader title="Workout Library" actionLabel={`${routines.length} routines`} />
        {routines.map((routine) => (
          <RoutineCard key={routine.id} routine={routine} onOpen={() => openRoutine(routine)} onStart={() => startRoutine(routine)} />
        ))}
      </View>

      <View style={styles.section}>
        <SectionHeader title="Workout History" actionLabel={loadingHistory ? "Loading" : `${history.length}`} />
        <Card>
          {loadingHistory ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={theme.colors.primary} />
              <Text style={styles.noticeText}>Loading completed workouts...</Text>
            </View>
          ) : history.length ? (
            history.slice(0, 8).map((workout, index) => (
              <View key={workout.id}>
                <ListRow
                  icon={CheckCircle2}
                  title={workout.routineName}
                  subtitle={`${formatDate(workout.loggedAt)} - ${workout.durationMinutes ?? 0} min - ${workout.exercisesCompleted}/${workout.totalExercises} exercises`}
                  value={workout.intensity ?? "done"}
                  color={theme.colors.primary}
                />
                {index < Math.min(history.length, 8) - 1 ? <View style={styles.divider} /> : null}
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>No completed workouts yet. Start a routine to build history.</Text>
          )}
        </Card>
      </View>
    </AppScreen>
  );
}

function FeaturedRoutineCard({ routine, onOpen, onStart }: { routine: WorkoutRoutine; onOpen: () => void; onStart: () => void }) {
  return (
    <Card style={styles.featuredCard}>
      <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => [styles.featuredPress, pressed && styles.pressed]}>
        <View style={styles.featuredHeader}>
          <View>
            <Text style={styles.routineGoal}>{getGoalLabel(routine.goal)}</Text>
            <Text style={styles.routineTitle}>{routine.name}</Text>
          </View>
          <View style={styles.difficultyPill}>
            <Text style={styles.difficultyText}>{routine.difficulty}</Text>
          </View>
        </View>
        <Text style={styles.routineMeta}>{routine.duration} min - {routine.exercises.length} exercises - guided rest timer</Text>
      </Pressable>
      <PrimaryButton onPress={onStart}>Start Recommended Workout</PrimaryButton>
    </Card>
  );
}

function RoutineCard({ routine, onOpen, onStart }: { routine: WorkoutRoutine; onOpen: () => void; onStart: () => void }) {
  return (
    <Card style={styles.routineCard}>
      <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => [styles.routinePress, pressed && styles.pressed]}>
        <View style={styles.routineTop}>
          <View style={styles.routineHeading}>
            <Text style={styles.routineGoal}>{getGoalLabel(routine.goal)}</Text>
            <Text style={styles.routineTitle}>{routine.name}</Text>
          </View>
          <CalendarClock color={theme.colors.secondary} size={22} />
        </View>
        <View style={styles.routineFacts}>
          <Fact label="Duration" value={`${routine.duration} min`} />
          <Fact label="Level" value={routine.difficulty} />
          <Fact label="Moves" value={`${routine.exercises.length}`} />
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onStart} style={({ pressed }) => [styles.startButton, pressed && styles.pressed]}>
        <Play color={theme.colors.onPrimary} size={19} />
        <Text style={styles.startButtonText}>Start</Text>
      </Pressable>
    </Card>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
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
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  heroIcon: {
    width: 60,
    height: 60,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.primary
  },
  heroCopy: {
    flex: 1,
    minWidth: 0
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
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  subtitle: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  metricGrid: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  metricCard: {
    flex: 1
  },
  errorCard: {
    backgroundColor: theme.colors.errorContainer
  },
  errorText: {
    color: theme.colors.onErrorContainer,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  section: {
    gap: theme.spacing.md
  },
  featuredCard: {
    gap: theme.spacing.md,
    borderWidth: 1.5,
    borderColor: theme.colors.primary
  },
  featuredPress: {
    gap: theme.spacing.md
  },
  featuredHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  routineGoal: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  routineTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  difficultyPill: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primaryFixed
  },
  difficultyText: {
    color: theme.colors.onPrimaryFixed,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  routineMeta: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  filterCard: {
    gap: theme.spacing.md
  },
  filterHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  filterTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  filterTabs: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm
  },
  filterChip: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceContainerLowest
  },
  filterChipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: "#eefaf8"
  },
  filterText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  filterTextActive: {
    color: theme.colors.primary
  },
  routineCard: {
    gap: theme.spacing.md
  },
  routinePress: {
    gap: theme.spacing.md
  },
  routineTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  routineHeading: {
    flex: 1,
    minWidth: 0
  },
  routineFacts: {
    flexDirection: "row",
    gap: theme.spacing.sm
  },
  fact: {
    flex: 1,
    gap: theme.spacing.xs,
    padding: theme.spacing.sm,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surfaceContainerLow
  },
  factLabel: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    textTransform: "uppercase"
  },
  factValue: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900"
  },
  startButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.primary
  },
  startButtonText: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  loadingRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  noticeText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  emptyText: {
    paddingVertical: theme.spacing.md,
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight,
    textAlign: "center"
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.outlineVariant
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }]
  }
});
