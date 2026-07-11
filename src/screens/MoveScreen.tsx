import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { CheckCircle2, Clock3, Dumbbell, Flame, Play, Repeat2, Timer } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { ActionTile, AppScreen, Card, ListRow, MetricCard, PrimaryButton, SectionHeader, TopBar } from "../components";
import { useAuth } from "../data/auth";
import { useProfile, type FitnessGoal } from "../data/profile";
import { todaySummary, workoutRoutines } from "../data/mockHealth";
import { createWorkoutLog, loadTodayWorkouts, type WorkoutLog, type WorkoutLogInput } from "../data/workoutsRepository";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

type WorkoutForm = {
  routineTitle: string;
  goal?: FitnessGoal;
  durationMinutes: string;
};

const goalOptions: FitnessGoal[] = ["Lose Fat", "Build Muscle", "Improve Endurance", "Stay Healthy"];

export function MoveScreen() {
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, isConfigured } = useAuth();
  const { profile } = useProfile();
  const featuredRoutine = workoutRoutines[0];
  const [workouts, setWorkouts] = useState<WorkoutLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [form, setForm] = useState<WorkoutForm>({
    routineTitle: featuredRoutine.title,
    goal: profile.goal ?? featuredRoutine.goal,
    durationMinutes: parseDuration(featuredRoutine.duration)
  });

  const refreshWorkouts = useCallback(async () => {
    if (!user || !isConfigured) {
      setWorkouts([]);
      return;
    }

    setLoading(true);
    setError(undefined);

    try {
      setWorkouts(await loadTodayWorkouts(user.id));
    } catch (loadError) {
      setError(getErrorMessage(loadError, "Could not load today's workouts."));
    } finally {
      setLoading(false);
    }
  }, [isConfigured, user]);

  useEffect(() => {
    void refreshWorkouts();
  }, [refreshWorkouts]);

  const summary = useMemo(() => summarizeWorkouts(workouts), [workouts]);
  const recentWorkouts = workouts.slice(0, 5);
  const canSave = Boolean(user && form.routineTitle.trim() && toNumber(form.durationMinutes) > 0);

  async function handleSaveWorkout() {
    if (!user || !canSave) {
      return;
    }

    setSaving(true);
    setError(undefined);

    const input: WorkoutLogInput = {
      userId: user.id,
      routineTitle: form.routineTitle.trim(),
      goal: form.goal,
      durationMinutes: toNumber(form.durationMinutes)
    };

    try {
      const nextWorkout = await createWorkoutLog(input);
      if (nextWorkout) {
        setWorkouts((current) => [nextWorkout, ...current]);
      }
    } catch (saveError) {
      setError(getErrorMessage(saveError, "Could not save this workout."));
    } finally {
      setSaving(false);
    }
  }

  function applyRoutine(routine: (typeof workoutRoutines)[number]) {
    setForm({
      routineTitle: routine.title,
      goal: routine.goal,
      durationMinutes: parseDuration(routine.duration)
    });
  }

  return (
    <AppScreen contentStyle={styles.screen}>
      <TopBar onMenuPress={() => rootNavigation.navigate("ProfileMore")} />

      <Card style={styles.heroCard}>
        <View style={styles.heroHeader}>
          <View style={styles.heroIcon}>
            <Dumbbell color={theme.colors.onPrimary} size={28} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.eyebrow}>Move & Workouts</Text>
            <Text style={styles.title}>Today's training log</Text>
            <Text style={styles.subtitle}>
              {user ? "Save completed workouts and build your training history." : "Sign in to save workouts to Supabase."}
            </Text>
          </View>
        </View>
        <View style={styles.metricGrid}>
          <MetricCard icon={Clock3} label="Active" value={`${summary.duration || todaySummary.activeMinutes}`} unit="min" color={theme.colors.secondary} style={styles.metricCard} />
          <MetricCard icon={Flame} label="Logged" value={`${summary.count}`} unit="workouts" color="#f97316" style={styles.metricCard} />
        </View>
      </Card>

      <Card style={styles.logCard}>
        <SectionHeader title="Log Workout" actionLabel={loading ? "Syncing" : "Today"} />
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
        {!user ? <Text style={styles.noticeText}>Create an account or sign in to save real workout logs.</Text> : null}

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Routine</Text>
          <TextInput
            placeholder="Workout name"
            placeholderTextColor={theme.colors.onSurfaceVariant}
            value={form.routineTitle}
            onChangeText={(routineTitle) => setForm((current) => ({ ...current, routineTitle }))}
            style={styles.textInput}
          />
        </View>

        <View style={styles.goalPicker}>
          {goalOptions.map((goal) => (
            <Pressable
              accessibilityRole="button"
              key={goal}
              onPress={() => setForm((current) => ({ ...current, goal }))}
              style={({ pressed }) => [
                styles.goalChip,
                form.goal === goal && styles.goalChipActive,
                pressed && styles.pressed
              ]}
            >
              <Text style={[styles.goalChipText, form.goal === goal && styles.goalChipTextActive]}>{goal}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.durationRow}>
          <View style={styles.durationInputWrap}>
            <Text style={styles.inputLabel}>Duration min</Text>
            <TextInput
              keyboardType="numeric"
              placeholder="30"
              placeholderTextColor={theme.colors.onSurfaceVariant}
              value={form.durationMinutes}
              onChangeText={(durationMinutes) => setForm((current) => ({ ...current, durationMinutes: durationMinutes.replace(/[^0-9]/g, "") }))}
              style={styles.textInput}
            />
          </View>
          <PrimaryButton disabled={!canSave || saving} onPress={handleSaveWorkout} style={styles.saveButton}>
            {saving ? "Saving..." : "Save Workout"}
          </PrimaryButton>
        </View>
      </Card>

      <View style={styles.actions}>
        <ActionTile icon={Play} label="Start" onPress={handleSaveWorkout} />
        <ActionTile icon={Timer} label="Timer" color={theme.colors.secondary} />
        <ActionTile icon={Repeat2} label="Routines" color={theme.colors.tertiary} />
      </View>

      <View style={styles.section}>
        <SectionHeader title="Featured Routine" actionLabel={featuredRoutine.duration} />
        <Card style={styles.routineCard}>
          <View style={styles.routineHeader}>
            <View style={styles.routineHeading}>
              <Text style={styles.routineGoal}>{featuredRoutine.goal}</Text>
              <Text style={styles.routineTitle}>{featuredRoutine.title}</Text>
            </View>
            <View style={styles.intensityPill}>
              <Text style={styles.intensityText}>{featuredRoutine.intensity}</Text>
            </View>
          </View>
          {featuredRoutine.exercises.map((exercise, index) => (
            <View key={exercise.name}>
              <ExerciseRow
                name={exercise.name}
                prescription={exercise.prescription}
                rest={exercise.rest}
                completed={index === 0}
              />
              {index < featuredRoutine.exercises.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))}
          <Pressable
            accessibilityRole="button"
            onPress={() => applyRoutine(featuredRoutine)}
            style={({ pressed }) => [styles.startButton, pressed && styles.pressed]}
          >
            <Play color={theme.colors.onPrimary} size={20} />
            <Text style={styles.startButtonText}>Use This Routine</Text>
          </Pressable>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Goal-Based Routines" />
        {workoutRoutines.map((routine) => (
          <Pressable key={routine.title} accessibilityRole="button" onPress={() => applyRoutine(routine)} style={({ pressed }) => pressed && styles.pressed}>
            <Card style={styles.routineSummary}>
              <View style={styles.routineSummaryTop}>
                <View style={styles.routineHeading}>
                  <Text style={styles.routineGoal}>{routine.goal}</Text>
                  <Text style={styles.routineTitle}>{routine.title}</Text>
                </View>
                <Text style={styles.duration}>{routine.duration}</Text>
              </View>
              <Text style={styles.routineMeta}>
                {routine.exercises.length} exercises · {routine.intensity} intensity
              </Text>
            </Card>
          </Pressable>
        ))}
      </View>

      <View style={styles.section}>
        <SectionHeader title="Recent Workouts" actionLabel={recentWorkouts.length ? `${recentWorkouts.length}` : "Empty"} />
        <Card>
          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={theme.colors.primary} />
              <Text style={styles.noticeText}>Loading today's workouts...</Text>
            </View>
          ) : recentWorkouts.length ? (
            recentWorkouts.map((workout, index) => (
              <View key={workout.id}>
                <ListRow
                  icon={CheckCircle2}
                  title={workout.routineTitle}
                  subtitle={`${workout.goal ?? "General"} · ${workout.durationMinutes ?? 0} min · ${formatTime(workout.completedAt)}`}
                  value="Done"
                />
                {index < recentWorkouts.length - 1 ? <View style={styles.divider} /> : null}
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>No workouts logged yet today.</Text>
          )}
        </Card>
      </View>
    </AppScreen>
  );
}

function ExerciseRow({
  name,
  prescription,
  rest,
  completed
}: {
  name: string;
  prescription: string;
  rest: string;
  completed: boolean;
}) {
  return (
    <ListRow
      icon={completed ? CheckCircle2 : Dumbbell}
      title={name}
      subtitle={`${prescription} · Rest ${rest}`}
      value={completed ? "Done" : "Next"}
      color={completed ? theme.colors.primary : theme.colors.secondary}
    />
  );
}

function summarizeWorkouts(workouts: WorkoutLog[]) {
  return workouts.reduce(
    (summary, workout) => ({
      count: summary.count + 1,
      duration: summary.duration + (workout.durationMinutes ?? 0)
    }),
    { count: 0, duration: 0 }
  );
}

function parseDuration(value: string) {
  return String(Number.parseInt(value, 10) || "");
}

function toNumber(value: string) {
  return Number.parseInt(value, 10) || 0;
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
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
  heroHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md
  },
  heroIcon: {
    width: 58,
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.lg,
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
  logCard: {
    gap: theme.spacing.md
  },
  inputGroup: {
    gap: theme.spacing.xs
  },
  inputLabel: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  textInput: {
    minHeight: 52,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.lg,
    color: theme.colors.onSurface,
    backgroundColor: theme.colors.surfaceContainerLowest,
    fontSize: theme.typography.bodyMd.fontSize
  },
  goalPicker: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm
  },
  goalChip: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceContainerLowest
  },
  goalChipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: "#eefaf8"
  },
  goalChipText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "700"
  },
  goalChipTextActive: {
    color: theme.colors.primary
  },
  durationRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: theme.spacing.md
  },
  durationInputWrap: {
    flex: 1,
    gap: theme.spacing.xs
  },
  saveButton: {
    flex: 1
  },
  actions: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  section: {
    gap: theme.spacing.md
  },
  routineCard: {
    gap: theme.spacing.md
  },
  routineHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  routineHeading: {
    flex: 1,
    minWidth: 0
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
    fontWeight: "800",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  intensityPill: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primaryFixed
  },
  intensityText: {
    color: theme.colors.onPrimaryFixed,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800"
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.outlineVariant
  },
  startButton: {
    minHeight: 52,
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
    fontWeight: "800"
  },
  routineSummary: {
    gap: theme.spacing.sm
  },
  routineSummaryTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: theme.spacing.md
  },
  duration: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800"
  },
  routineMeta: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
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
  errorText: {
    color: theme.colors.error,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }]
  }
});
