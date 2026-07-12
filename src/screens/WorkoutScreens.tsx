import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RouteProp } from "@react-navigation/native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Check, ChevronLeft, Clock3, Dumbbell, Flame, Pause, Play, SkipForward, Sparkles, Timer, Trophy } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";

import { AppScreen, Card, PrimaryButton, SecondaryButton, SectionHeader } from "../components";
import { ExerciseDetailModal, RestTimer, SetTracker, WorkoutMediaPreview } from "../components/workouts";
import { useAuth } from "../data/auth";
import type { RootStackParamList } from "../navigation";
import {
  getGoalLabel,
  getIntensityFromDifficulty,
  getWorkoutDetails,
  logWorkout,
  type WorkoutDetails,
  type WorkoutExerciseDetail
} from "../services/WorkoutService";
import { HapticService } from "../services/HapticService";
import { SoundService } from "../services/SoundService";
import { useFitAITheme } from "../theme/ThemeProvider";

export function WorkoutDetailScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "WorkoutDetail">>();
  const { theme } = useFitAITheme();
  const workout = getWorkoutDetails(route.params.routineId);
  const [selectedExercise, setSelectedExercise] = useState<WorkoutExerciseDetail | undefined>();

  if (!workout) {
    return <WorkoutNotFound />;
  }

  const muscles = Array.from(new Set(workout.exercises.flatMap((entry) => entry.exercise.muscle_group))).slice(0, 6);
  const equipment = Array.from(new Set(workout.exercises.map((entry) => entry.exercise.equipment))).slice(0, 4);

  return (
    <AppScreen contentStyle={styles.screen}>
      <Header title="Workout Detail" />

      <Card style={styles.heroCard}>
        <WorkoutMediaPreview title={workout.name} label="Guided workout preview" />
        <View style={styles.heroCopy}>
          <Text style={[styles.eyebrow, { color: theme.colors.primary }]}>{getGoalLabel(workout.goal)}</Text>
          <Text style={[styles.title, { color: theme.colors.onSurface }]}>{workout.name}</Text>
          <Text style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}>
            {workout.difficulty} - {workout.duration} min - {workout.exercises.length} exercises - {totalSets(workout)} total sets
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: "0%", backgroundColor: theme.colors.primary }]} />
        </View>
        <View style={styles.badgeRow}>
          {[...muscles, ...equipment].map((badge) => (
            <Badge key={badge} label={badge} />
          ))}
        </View>
        <PrimaryButton onPress={() => navigation.navigate("ActiveWorkout", { routineId: workout.id })}>
          <View style={styles.buttonInner}>
            <Play color={theme.colors.onPrimary} size={18} />
            <Text style={[styles.primaryButtonText, { color: theme.colors.onPrimary }]}>Start Workout</Text>
          </View>
        </PrimaryButton>
      </Card>

      <View style={styles.statGrid}>
        <StatCard icon={<Clock3 color={theme.colors.secondary} size={21} />} label="Duration" value={`${workout.duration} min`} />
        <StatCard icon={<Flame color="#f97316" size={21} />} label="Intensity" value={getIntensityFromDifficulty(workout.difficulty)} />
      </View>

      <View style={styles.section}>
        <SectionHeader title="Exercise Plan" actionLabel="Tap to inspect" />
        {workout.exercises.map((entry, index) => (
          <ExercisePlanCard
            key={`${entry.exercise_id}-${index}`}
            entry={entry}
            index={index}
            onPress={() => setSelectedExercise(entry)}
          />
        ))}
      </View>

      <ExerciseDetailModal
        visible={Boolean(selectedExercise)}
        exercise={selectedExercise}
        onClose={() => setSelectedExercise(undefined)}
      />
    </AppScreen>
  );
}

export function ActiveWorkoutScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "ActiveWorkout">>();
  const { user } = useAuth();
  const { theme } = useFitAITheme();
  const workout = getWorkoutDetails(route.params.routineId);
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [completedSets, setCompletedSets] = useState<number[]>(() => workout?.exercises.map(() => 0) ?? []);
  const [restRemaining, setRestRemaining] = useState(0);
  const [paused, setPaused] = useState(false);
  const [saving, setSaving] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | undefined>();
  const [detailVisible, setDetailVisible] = useState(false);
  const completionPulse = useSharedValue(0);
  const startedAt = useRef(Date.now());

  useEffect(() => {
    if (restRemaining <= 0 || completed || paused) {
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
  }, [completed, paused, restRemaining]);

  const currentEntry = workout?.exercises[exerciseIndex];
  const nextEntry = workout?.exercises[exerciseIndex + 1];
  const currentCompletedSets = completedSets[exerciseIndex] ?? 0;
  const finishedAllSets = workout ? completedSets.every((sets, index) => sets >= workout.exercises[index].sets) : false;
  const progress = workout ? completedSets.reduce((total, sets) => total + sets, 0) / totalSets(workout) : 0;
  const elapsedMinutes = Math.max(1, Math.round((Date.now() - startedAt.current) / 60000));

  const sparkleStyle = useAnimatedStyle(() => ({
    opacity: completionPulse.value,
    transform: [{ scale: 0.7 + completionPulse.value * 0.8 }, { rotate: `${completionPulse.value * 25}deg` }]
  }));

  if (!workout || !currentEntry) {
    return <WorkoutNotFound />;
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
    if (!workout || restRemaining > 0 || paused) {
      return;
    }

    const entry = workout.exercises[exerciseIndex];
    const nextCompletedSets = [...completedSets];
    nextCompletedSets[exerciseIndex] = Math.min((nextCompletedSets[exerciseIndex] ?? 0) + 1, entry.sets);
    setCompletedSets(nextCompletedSets);
    HapticService.success();
    SoundService.play("success");
    completionPulse.value = withSequence(withTiming(1, { duration: 120 }), withSpring(0, { damping: 9, stiffness: 180 }));

    const isEverythingComplete = nextCompletedSets.every((sets, index) => sets >= workout.exercises[index].sets);
    if (!isEverythingComplete) {
      setRestRemaining(entry.rest_seconds);
    }
  }

  function skipExercise() {
    if (!workout || exerciseIndex >= workout.exercises.length - 1) {
      return;
    }

    HapticService.warning();
    setRestRemaining(0);
    setExerciseIndex((current) => Math.min(current + 1, workout.exercises.length - 1));
  }

  async function finishWorkout() {
    if (!workout || !finishedAllSets) {
      HapticService.warning();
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
      HapticService.success();
      SoundService.play("success");
      setCompleted(true);
    } catch (error) {
      HapticService.error();
      setSaveMessage(error instanceof Error ? error.message : "Could not save workout.");
    } finally {
      setSaving(false);
    }
  }

  if (completed) {
    return (
      <AppScreen contentStyle={styles.completionScreen}>
        <Card style={styles.completionCard}>
          <View style={[styles.completionIcon, { backgroundColor: theme.colors.primary }]}>
            <Trophy color={theme.colors.onPrimary} size={34} />
          </View>
          <Text style={[styles.completionTitle, { color: theme.colors.onSurface }]}>Great Job!</Text>
          <Text style={[styles.completionSubtitle, { color: theme.colors.onSurfaceVariant }]}>{workout.name} is complete.</Text>
          {saveMessage ? <Text style={[styles.statusText, { color: theme.colors.onSurfaceVariant }]}>{saveMessage}</Text> : null}
          <View style={styles.statGrid}>
            <StatCard label="Minutes" value={`${elapsedMinutes}`} />
            <StatCard label="Exercises" value={`${workout.exercises.length}`} />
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
          <View>
            <Text style={[styles.eyebrow, { color: theme.colors.primary }]}>{workout.name}</Text>
            <Text style={[styles.statusText, { color: theme.colors.onSurfaceVariant }]}>Exercise {exerciseIndex + 1} of {workout.exercises.length}</Text>
          </View>
          <Text style={[styles.progressCount, { color: theme.colors.primary }]}>{Math.round(progress * 100)}%</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.min(progress * 100, 100)}%`, backgroundColor: theme.colors.primary }]} />
        </View>
      </Card>

      <Card style={styles.exerciseCard}>
        <Pressable accessibilityRole="button" onPress={() => setDetailVisible(true)}>
          <WorkoutMediaPreview title={currentEntry.exercise.name} label="Tap for form details" />
        </Pressable>
        <Animated.View pointerEvents="none" style={[styles.sparkle, sparkleStyle]}>
          <Sparkles color={theme.colors.primary} size={38} />
        </Animated.View>
        <View style={styles.heroCopy}>
          <Text style={[styles.eyebrow, { color: theme.colors.primary }]}>{currentEntry.exercise.equipment}</Text>
          <Text style={[styles.title, { color: theme.colors.onSurface }]}>{currentEntry.exercise.name}</Text>
          <Text style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}>{currentEntry.exercise.instructions}</Text>
        </View>

        <View style={styles.badgeRow}>
          {currentEntry.exercise.muscle_group.map((muscle) => (
            <Badge key={muscle} label={muscle} />
          ))}
        </View>

        <View style={styles.prescriptionRow}>
          <StatCard label="Sets" value={`${currentEntry.sets}`} />
          <StatCard label="Reps" value={`${currentEntry.reps}`} />
          <StatCard label="Rest" value={`${currentEntry.rest_seconds}s`} />
        </View>

        <SetTracker total={currentEntry.sets} completed={currentCompletedSets} />

        {restRemaining > 0 ? (
          <View style={[styles.restPanel, { backgroundColor: theme.colors.surfaceContainerLow }]}>
            <RestTimer remaining={restRemaining} total={currentEntry.rest_seconds} />
            <Text style={[styles.statusText, { color: theme.colors.onSurfaceVariant }]}>
              {paused ? "Paused during rest." : "Rest, breathe, then continue."}
            </Text>
          </View>
        ) : null}

        {nextEntry ? (
          <Card style={styles.nextCard}>
            <Text style={[styles.eyebrow, { color: theme.colors.primary }]}>Next up</Text>
            <Text style={[styles.nextTitle, { color: theme.colors.onSurface }]}>{nextEntry.exercise.name}</Text>
            <Text style={[styles.statusText, { color: theme.colors.onSurfaceVariant }]}>
              {nextEntry.sets} x {nextEntry.reps} - rest {nextEntry.rest_seconds}s
            </Text>
          </Card>
        ) : null}

        <PrimaryButton disabled={restRemaining > 0 || paused || currentCompletedSets >= currentEntry.sets} onPress={completeSet}>
          {currentCompletedSets >= currentEntry.sets ? "Exercise Complete" : "Complete Set"}
        </PrimaryButton>

        <View style={styles.controlRow}>
          <SecondaryButton
            onPress={() => {
              HapticService.selection();
              setPaused((current) => !current);
            }}
            style={styles.controlButton}
          >
            <View style={styles.buttonInner}>
              {paused ? <Play color={theme.colors.primary} size={17} /> : <Pause color={theme.colors.primary} size={17} />}
              <Text style={[styles.secondaryButtonText, { color: theme.colors.primary }]}>{paused ? "Resume" : "Pause"}</Text>
            </View>
          </SecondaryButton>
          <SecondaryButton disabled={!nextEntry} onPress={skipExercise} style={styles.controlButton}>
            <View style={styles.buttonInner}>
              <SkipForward color={theme.colors.primary} size={17} />
              <Text style={[styles.secondaryButtonText, { color: theme.colors.primary }]}>Skip</Text>
            </View>
          </SecondaryButton>
        </View>

        <SecondaryButton disabled={!finishedAllSets || saving} onPress={finishWorkout}>
          {saving ? "Saving..." : finishedAllSets ? "Finish Workout" : "Finish Locked"}
        </SecondaryButton>
      </Card>

      <ExerciseDetailModal
        visible={detailVisible}
        exercise={currentEntry}
        completedSets={currentCompletedSets}
        restRemaining={restRemaining}
        onCompleteSet={completeSet}
        onClose={() => setDetailVisible(false)}
      />
    </AppScreen>
  );
}

function WorkoutNotFound() {
  const { theme } = useFitAITheme();

  return (
    <AppScreen contentStyle={styles.screen}>
      <Header title="Workout" />
      <Card style={styles.statusCard}>
        <Text style={[styles.statusTitle, { color: theme.colors.onSurface }]}>Workout not found</Text>
        <Text style={[styles.statusText, { color: theme.colors.onSurfaceVariant }]}>Return to Move and choose another routine.</Text>
      </Card>
    </AppScreen>
  );
}

function Header({ title }: { title: string }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { theme } = useFitAITheme();

  function handleBack() {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }

    navigation.navigate("Main", { screen: "Move" });
  }

  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        onPress={handleBack}
        style={({ pressed }) => [
          styles.backButton,
          { backgroundColor: theme.glass.backgroundColor, borderColor: theme.glass.borderColor },
          pressed && styles.pressed
        ]}
      >
        <ChevronLeft color={theme.colors.primary} size={22} />
        <Text style={[styles.backButtonText, { color: theme.colors.primary }]}>Back</Text>
      </Pressable>
      <Text style={[styles.headerTitle, { color: theme.colors.onSurface }]}>{title}</Text>
    </View>
  );
}

function ExercisePlanCard({ entry, index, onPress }: { entry: WorkoutExerciseDetail; index: number; onPress: () => void }) {
  const { theme } = useFitAITheme();

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [pressed && styles.pressed]}>
      <Card style={styles.planCard}>
        <WorkoutMediaPreview title={entry.exercise.name} label={`Move ${index + 1}`} compact />
        <View style={styles.planCopy}>
          <Text style={[styles.planTitle, { color: theme.colors.onSurface }]}>{entry.exercise.name}</Text>
          <Text style={[styles.statusText, { color: theme.colors.onSurfaceVariant }]}>
            {entry.sets} sets x {entry.reps} reps - {entry.rest_seconds}s rest
          </Text>
          <View style={styles.badgeRow}>
            {[...entry.exercise.muscle_group.slice(0, 3), entry.exercise.equipment].map((badge) => (
              <Badge key={badge} label={badge} />
            ))}
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

function StatCard({ icon, label, value }: { icon?: React.ReactNode; label: string; value: string }) {
  const { theme } = useFitAITheme();

  return (
    <Card style={styles.statCard}>
      {icon}
      <Text style={[styles.statValue, { color: theme.colors.onSurface }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: theme.colors.onSurfaceVariant }]}>{label}</Text>
    </Card>
  );
}

function Badge({ label }: { label: string }) {
  const { theme } = useFitAITheme();

  return (
    <View style={[styles.badge, { backgroundColor: theme.colors.surfaceContainerLow, borderColor: theme.colors.outlineVariant }]}>
      <Text style={[styles.badgeText, { color: theme.colors.onSurfaceVariant }]}>{label.replace(/_/g, " ")}</Text>
    </View>
  );
}

function totalSets(workout: WorkoutDetails) {
  return workout.exercises.reduce((total, entry) => total + entry.sets, 0);
}

const styles = StyleSheet.create({
  screen: {
    gap: 18,
    paddingBottom: 132
  },
  header: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  backButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingLeft: 10,
    paddingRight: 14,
    borderWidth: 1,
    borderRadius: 999
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  headerTitle: {
    flex: 1,
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 30
  },
  heroCard: {
    gap: 16,
    borderRadius: 28
  },
  heroCopy: {
    gap: 6
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16,
    textTransform: "uppercase"
  },
  title: {
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 34
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22
  },
  progressTrack: {
    height: 11,
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.12)"
  },
  progressFill: {
    height: "100%",
    borderRadius: 999
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: 999
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "capitalize"
  },
  buttonInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  statGrid: {
    flexDirection: "row",
    gap: 12
  },
  statCard: {
    flex: 1,
    alignItems: "center",
    gap: 5,
    padding: 14
  },
  statValue: {
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 26,
    textTransform: "capitalize"
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  section: {
    gap: 12
  },
  planCard: {
    gap: 14
  },
  planCopy: {
    gap: 8
  },
  planTitle: {
    fontSize: 19,
    fontWeight: "900",
    lineHeight: 24
  },
  statusCard: {
    gap: 8
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 24
  },
  statusText: {
    fontSize: 14,
    lineHeight: 20
  },
  progressCard: {
    gap: 12
  },
  progressHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14
  },
  progressCount: {
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 24
  },
  exerciseCard: {
    gap: 16
  },
  sparkle: {
    position: "absolute",
    right: 34,
    top: 34,
    zIndex: 20
  },
  prescriptionRow: {
    flexDirection: "row",
    gap: 10
  },
  restPanel: {
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: 24
  },
  nextCard: {
    gap: 4,
    padding: 14
  },
  nextTitle: {
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 24
  },
  controlRow: {
    flexDirection: "row",
    gap: 10
  },
  controlButton: {
    flex: 1
  },
  completionScreen: {
    flexGrow: 1,
    justifyContent: "center",
    gap: 18
  },
  completionCard: {
    alignItems: "center",
    gap: 18,
    borderRadius: 30
  },
  completionIcon: {
    width: 78,
    height: 78,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999
  },
  completionTitle: {
    fontSize: 32,
    fontWeight: "900",
    lineHeight: 38
  },
  completionSubtitle: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center"
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.99 }]
  }
});
