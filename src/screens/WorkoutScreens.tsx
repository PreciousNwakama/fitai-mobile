import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RouteProp } from "@react-navigation/native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Check, ChevronLeft, Clock3, Dumbbell, Flame, Play, Timer, Trophy } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";

import { AppScreen, Card, ListRow, PrimaryButton, ProgressRing, SectionHeader, SecondaryButton } from "../components";
import { useAuth } from "../data/auth";
import type { RootStackParamList } from "../navigation";
import {
  getGoalLabel,
  getIntensityFromDifficulty,
  getWorkoutDetails,
  logWorkout,
  type WorkoutDetails
} from "../services/WorkoutService";
import { theme } from "../theme";

export function WorkoutDetailScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "WorkoutDetail">>();
  const workout = getWorkoutDetails(route.params.routineId);

  if (!workout) {
    return (
      <AppScreen contentStyle={styles.screen}>
        <Header title="Workout" />
        <Card style={styles.statusCard}>
          <Text style={styles.statusTitle}>Workout not found</Text>
          <Text style={styles.statusText}>Return to Move and choose another routine.</Text>
        </Card>
      </AppScreen>
    );
  }

  return (
    <AppScreen contentStyle={styles.screen}>
      <Header title="Workout Detail" />

      <Card style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={styles.heroIcon}>
            <Dumbbell color={theme.colors.onPrimary} size={28} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.eyebrow}>{getGoalLabel(workout.goal)}</Text>
            <Text style={styles.title}>{workout.name}</Text>
            <Text style={styles.subtitle}>{workout.difficulty} - {workout.duration} min - {workout.exercises.length} exercises</Text>
          </View>
        </View>
        <PrimaryButton onPress={() => navigation.navigate("ActiveWorkout", { routineId: workout.id })}>
          Start Workout
        </PrimaryButton>
      </Card>

      <View style={styles.statGrid}>
        <Card style={styles.statCard}>
          <Clock3 color={theme.colors.secondary} size={22} />
          <Text style={styles.statValue}>{workout.duration}</Text>
          <Text style={styles.statLabel}>minutes</Text>
        </Card>
        <Card style={styles.statCard}>
          <Flame color="#f97316" size={22} />
          <Text style={styles.statValue}>{getIntensityFromDifficulty(workout.difficulty)}</Text>
          <Text style={styles.statLabel}>intensity</Text>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Exercise Plan" actionLabel={`${totalSets(workout)} sets`} />
        <Card>
          {workout.exercises.map((entry, index) => (
            <View key={`${entry.exercise_id}-${index}`}>
              <ListRow
                icon={Dumbbell}
                title={entry.exercise.name}
                subtitle={`${entry.sets} sets x ${entry.reps} reps - Rest ${entry.rest_seconds}s`}
                value={entry.exercise.equipment}
                color={theme.colors.primary}
              />
              {index < workout.exercises.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))}
        </Card>
      </View>

      <Card style={styles.statusCard}>
        <Timer color={theme.colors.secondary} size={22} />
        <View style={styles.statusCopy}>
          <Text style={styles.statusTitle}>Guided session</Text>
          <Text style={styles.statusText}>Each exercise includes form media, set tracking, rest countdown, and workout logging.</Text>
        </View>
      </Card>
    </AppScreen>
  );
}

export function ActiveWorkoutScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "ActiveWorkout">>();
  const { user } = useAuth();
  const workout = getWorkoutDetails(route.params.routineId);
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [completedSets, setCompletedSets] = useState<number[]>(() => workout?.exercises.map(() => 0) ?? []);
  const [restRemaining, setRestRemaining] = useState(0);
  const [saving, setSaving] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | undefined>();
  const startedAt = useRef(Date.now());

  useEffect(() => {
    if (restRemaining <= 0 || completed) {
      return;
    }

    const interval = setInterval(() => {
      setRestRemaining((current) => {
        if (current <= 1) {
          moveToNextExerciseIfNeeded();
          return 0;
        }

        return current - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [completed, restRemaining]);

  const currentEntry = workout?.exercises[exerciseIndex];
  const currentCompletedSets = completedSets[exerciseIndex] ?? 0;
  const finishedAllSets = workout ? completedSets.every((sets, index) => sets >= workout.exercises[index].sets) : false;
  const progress = workout ? completedSets.reduce((total, sets) => total + sets, 0) / totalSets(workout) : 0;
  const elapsedMinutes = Math.max(1, Math.round((Date.now() - startedAt.current) / 60000));

  if (!workout || !currentEntry) {
    return (
      <AppScreen contentStyle={styles.screen}>
        <Header title="Workout" />
        <Card style={styles.statusCard}>
          <Text style={styles.statusTitle}>Workout not found</Text>
          <Text style={styles.statusText}>Return to Move and choose another routine.</Text>
        </Card>
      </AppScreen>
    );
  }

  function moveToNextExerciseIfNeeded() {
    if (!workout) {
      return;
    }

    setExerciseIndex((current) => {
      const isExerciseComplete = (completedSets[current] ?? 0) >= workout.exercises[current].sets;
      if (isExerciseComplete && current < workout.exercises.length - 1) {
        return current + 1;
      }

      return current;
    });
  }

  function completeSet() {
    if (!workout || restRemaining > 0) {
      return;
    }

    const entry = workout.exercises[exerciseIndex];
    const nextCompletedSets = [...completedSets];
    nextCompletedSets[exerciseIndex] = Math.min((nextCompletedSets[exerciseIndex] ?? 0) + 1, entry.sets);
    setCompletedSets(nextCompletedSets);

    const isEverythingComplete = nextCompletedSets.every((sets, index) => sets >= workout.exercises[index].sets);
    if (!isEverythingComplete) {
      setRestRemaining(entry.rest_seconds);
    }
  }

  async function finishWorkout() {
    if (!workout || !finishedAllSets) {
      return;
    }

    setSaving(true);
    setSaveMessage(undefined);

    try {
      if (user) {
        await logWorkout(user.id, {
          routineName: workout.name,
          goal: workout.goal,
          durationMinutes: elapsedMinutes,
          exercisesCompleted: workout.exercises.length,
          totalExercises: workout.exercises.length,
          intensity: getIntensityFromDifficulty(workout.difficulty),
          notes: "Completed in FitAI guided workout.",
          exerciseLogs: workout.exercises.map((entry, index) => ({
            exerciseName: entry.exercise.name,
            setsCompleted: completedSets[index] ?? 0,
            repsCompleted: (completedSets[index] ?? 0) * entry.reps
          }))
        });
        setSaveMessage("Saved to workout history.");
      } else {
        setSaveMessage("Workout complete. Sign in to save history.");
      }
      setCompleted(true);
    } catch (error) {
      setSaveMessage(error instanceof Error ? error.message : "Could not save workout.");
    } finally {
      setSaving(false);
    }
  }

  if (completed) {
    return (
      <AppScreen contentStyle={styles.completionScreen}>
        <Confetti />
        <Card style={styles.completionCard}>
          <View style={styles.completionIcon}>
            <Trophy color={theme.colors.onPrimary} size={34} />
          </View>
          <Text style={styles.completionTitle}>Great Job!</Text>
          <Text style={styles.completionSubtitle}>{workout.name} is complete.</Text>
          {saveMessage ? <Text style={styles.statusText}>{saveMessage}</Text> : null}
          <View style={styles.statGrid}>
            <Card style={styles.statCard}>
              <Text style={styles.statValue}>{elapsedMinutes}</Text>
              <Text style={styles.statLabel}>minutes</Text>
            </Card>
            <Card style={styles.statCard}>
              <Text style={styles.statValue}>{workout.exercises.length}</Text>
              <Text style={styles.statLabel}>exercises</Text>
            </Card>
          </View>
          <PrimaryButton onPress={() => navigation.navigate("Main", { screen: "Move" })}>
            Return to Workouts
          </PrimaryButton>
        </Card>
      </AppScreen>
    );
  }

  return (
    <AppScreen contentStyle={styles.screen}>
      <Header title="Active Workout" />

      <Card style={styles.progressCard}>
        <View style={styles.progressHeader}>
          <Text style={styles.eyebrow}>{workout.name}</Text>
          <Text style={styles.progressCount}>{Math.round(progress * 100)}%</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.min(progress * 100, 100)}%` }]} />
        </View>
      </Card>

      <Card style={styles.exerciseCard}>
        <FormPreview
          name={currentEntry.exercise.name}
          equipment={currentEntry.exercise.equipment}
          muscles={currentEntry.exercise.muscle_group}
        />
        <Text style={styles.eyebrow}>Exercise {exerciseIndex + 1} of {workout.exercises.length}</Text>
        <Text style={styles.title}>{currentEntry.exercise.name}</Text>
        <Text style={styles.subtitle}>{currentEntry.exercise.instructions}</Text>
        <Text style={styles.prescription}>{currentEntry.sets} x {currentEntry.reps} reps</Text>

        <View style={styles.setDots}>
          {Array.from({ length: currentEntry.sets }).map((_, index) => (
            <View key={index} style={[styles.setDot, index < currentCompletedSets && styles.setDotComplete]}>
              {index < currentCompletedSets ? <Check color={theme.colors.onPrimary} size={13} /> : null}
            </View>
          ))}
        </View>

        {restRemaining > 0 ? (
          <View style={styles.restPanel}>
            <ProgressRing
              progress={restRemaining / currentEntry.rest_seconds}
              value={`${restRemaining}`}
              label="rest sec"
              size={128}
              strokeWidth={10}
            />
            <Text style={styles.statusText}>Rest, breathe, and get ready for the next set.</Text>
          </View>
        ) : null}

        <PrimaryButton disabled={restRemaining > 0 || currentCompletedSets >= currentEntry.sets} onPress={completeSet}>
          {currentCompletedSets >= currentEntry.sets ? "Exercise Complete" : "Complete Set"}
        </PrimaryButton>
        <SecondaryButton disabled={!finishedAllSets || saving} onPress={finishWorkout}>
          {saving ? "Saving..." : finishedAllSets ? "Finish Workout" : "Finish Workout Locked"}
        </SecondaryButton>
      </Card>
    </AppScreen>
  );
}

function Header({ title }: { title: string }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  function handleBack() {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }

    navigation.navigate("Main", { screen: "Move" });
  }

  return (
    <View style={styles.header}>
      <Pressable accessibilityRole="button" onPress={handleBack} style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}>
        <ChevronLeft color={theme.colors.primary} size={22} />
        <Text style={styles.backButtonText}>Back</Text>
      </Pressable>
      <Text style={styles.headerTitle}>{title}</Text>
    </View>
  );
}

function FormPreview({ name, equipment, muscles }: { name: string; equipment: string; muscles: string[] }) {
  return (
    <View style={styles.formPreview}>
      <View style={styles.formPreviewIcon}>
        <Dumbbell color={theme.colors.onPrimary} size={38} />
      </View>
      <View style={styles.formPreviewLines}>
        <View style={styles.formPreviewLinePrimary} />
        <View style={styles.formPreviewLine} />
        <View style={styles.formPreviewLineShort} />
      </View>
      <View style={styles.formPreviewCopy}>
        <Text style={styles.formPreviewTitle}>{name}</Text>
        <Text style={styles.formPreviewText}>{equipment} - {muscles.slice(0, 3).join(", ")}</Text>
      </View>
    </View>
  );
}

function Confetti() {
  const values = useRef(Array.from({ length: 18 }, () => new Animated.Value(0))).current;

  useEffect(() => {
    const animations = values.map((value, index) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(index * 80),
          Animated.timing(value, {
            toValue: 1,
            duration: 1200,
            useNativeDriver: true
          }),
          Animated.timing(value, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true
          })
        ])
      )
    );

    Animated.stagger(35, animations).start();
    return () => animations.forEach((animation) => animation.stop());
  }, [values]);

  return (
    <View pointerEvents="none" style={styles.confettiLayer}>
      {values.map((value, index) => (
        <Animated.View
          key={index}
          style={[
            styles.confettiPiece,
            {
              left: `${8 + ((index * 11) % 84)}%`,
              backgroundColor: confettiColors[index % confettiColors.length],
              transform: [
                {
                  translateY: value.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-40, 520]
                  })
                },
                {
                  rotate: value.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["0deg", "270deg"]
                  })
                }
              ],
              opacity: value.interpolate({
                inputRange: [0, 0.15, 0.85, 1],
                outputRange: [0, 1, 1, 0]
              })
            }
          ]}
        />
      ))}
    </View>
  );
}

const confettiColors = [theme.colors.primary, theme.colors.secondary, theme.colors.tertiary, "#f97316"];

function totalSets(workout: WorkoutDetails) {
  return workout.exercises.reduce((total, entry) => total + entry.sets, 0);
}

const styles = StyleSheet.create({
  screen: {
    gap: theme.spacing.lg,
    paddingBottom: 112
  },
  header: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  backButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.xs,
    paddingLeft: theme.spacing.sm,
    paddingRight: theme.spacing.md,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceContainerLowest
  },
  backButtonPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.98 }]
  },
  backButtonText: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  headerTitle: {
    color: theme.colors.primary,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.headlineMd.lineHeight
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
    fontWeight: "900",
    lineHeight: theme.typography.headlineMd.lineHeight
  },
  subtitle: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  statGrid: {
    flexDirection: "row",
    gap: theme.spacing.md
  },
  statCard: {
    flex: 1,
    alignItems: "center",
    gap: theme.spacing.xs
  },
  statValue: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineMd.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.headlineMd.lineHeight,
    textTransform: "capitalize"
  },
  statLabel: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelSm.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelSm.lineHeight,
    textTransform: "uppercase"
  },
  section: {
    gap: theme.spacing.md
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.colors.outlineVariant
  },
  statusCard: {
    flexDirection: "row",
    gap: theme.spacing.md,
    backgroundColor: "#eefaf8"
  },
  statusCopy: {
    flex: 1
  },
  statusTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "800",
    lineHeight: theme.typography.labelMd.lineHeight
  },
  statusText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight
  },
  progressCard: {
    gap: theme.spacing.md
  },
  progressHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  progressCount: {
    color: theme.colors.primary,
    fontSize: theme.typography.labelMd.fontSize,
    fontWeight: "900"
  },
  progressTrack: {
    height: 12,
    overflow: "hidden",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceContainer
  },
  progressFill: {
    height: "100%",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primary
  },
  exerciseCard: {
    gap: theme.spacing.md
  },
  formPreview: {
    width: "100%",
    aspectRatio: 1.45,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.md,
    overflow: "hidden",
    padding: theme.spacing.lg,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surfaceContainer
  },
  formPreviewIcon: {
    width: 78,
    height: 78,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primary
  },
  formPreviewLines: {
    position: "absolute",
    right: theme.spacing.lg,
    top: theme.spacing.lg,
    gap: theme.spacing.sm,
    opacity: 0.38
  },
  formPreviewLinePrimary: {
    width: 96,
    height: 10,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primary
  },
  formPreviewLine: {
    width: 72,
    height: 10,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.secondary
  },
  formPreviewLineShort: {
    width: 48,
    height: 10,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.tertiary
  },
  formPreviewCopy: {
    alignItems: "center",
    gap: theme.spacing.xs
  },
  formPreviewTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight,
    textAlign: "center"
  },
  formPreviewText: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.labelMd.fontSize,
    lineHeight: theme.typography.labelMd.lineHeight,
    textAlign: "center",
    textTransform: "capitalize"
  },
  prescription: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.bodyLg.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.bodyLg.lineHeight
  },
  setDots: {
    flexDirection: "row",
    gap: theme.spacing.sm
  },
  setDot: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceContainerLowest
  },
  setDotComplete: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primary
  },
  restPanel: {
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surfaceContainerLow
  },
  completionScreen: {
    flexGrow: 1,
    justifyContent: "center",
    gap: theme.spacing.lg
  },
  completionCard: {
    alignItems: "center",
    gap: theme.spacing.lg,
    borderRadius: theme.radii.xl
  },
  completionIcon: {
    width: 76,
    height: 76,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.primary
  },
  completionTitle: {
    color: theme.colors.onSurface,
    fontSize: theme.typography.headlineLgMobile.fontSize,
    fontWeight: "900",
    lineHeight: theme.typography.headlineLgMobile.lineHeight
  },
  completionSubtitle: {
    color: theme.colors.onSurfaceVariant,
    fontSize: theme.typography.bodyMd.fontSize,
    lineHeight: theme.typography.bodyMd.lineHeight,
    textAlign: "center"
  },
  confettiLayer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 10
  },
  confettiPiece: {
    position: "absolute",
    top: -32,
    width: 10,
    height: 18,
    borderRadius: 3
  }
});
