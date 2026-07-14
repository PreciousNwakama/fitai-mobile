import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RouteProp } from "@react-navigation/native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Check, ChevronLeft, ClipboardList, Dumbbell, Heart, Pause, Play, Settings, SkipForward, Sparkles, Square, Target } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { useTranslation } from "react-i18next";

import { AppScreen } from "../components";
import { RestTimer, SetTracker } from "../components/workouts";
import type { RootStackParamList } from "../navigation";
import { getWorkoutDetails, workoutRoutines, type WorkoutDetails, type WorkoutExerciseDetail } from "../services/WorkoutService";
import { HapticService } from "../services/HapticService";
import { SoundService } from "../services/SoundService";
import {
  localizeDifficulty,
  localizeEquipment,
  localizeExerciseCategory,
  localizeExerciseInstructions,
  localizeExerciseName,
  localizeMuscle,
  localizeWorkoutName
} from "../utils/workoutLocalization";

const fallbackImageUrl = "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=80";

export function ExerciseDetailScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "ExerciseDetail">>();
  const workout = useMemo(
    () => resolveWorkout(route.params.routineId, route.params.exerciseId),
    [route.params.exerciseId, route.params.routineId]
  );
  const initialIndex = useMemo(() => getInitialExerciseIndex(workout, route.params.exerciseId, route.params.exerciseIndex), [route.params.exerciseId, route.params.exerciseIndex, workout]);
  const [exerciseIndex, setExerciseIndex] = useState(initialIndex);
  const [completedSets, setCompletedSets] = useState(0);
  const [restRemaining, setRestRemaining] = useState(0);
  const [paused, setPaused] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const sparkle = useSharedValue(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const entry = workout?.exercises[exerciseIndex];
  const nextEntry = workout?.exercises[exerciseIndex + 1];
  const workoutName = workout ? localizeWorkoutName(i18n.language, workout.id, workout.name) : "";
  const exerciseName = entry ? localizeExerciseName(i18n.language, entry.exercise.id, entry.exercise.name) : "";
  const exerciseInstructions = entry ? localizeExerciseInstructions(i18n.language, entry.exercise.id, entry.exercise.instructions) : "";
  const progress = entry ? completedSets / entry.sets : 0;
  const progressStyle = useAnimatedStyle(() => ({
    width: `${Math.min(progress * 100, 100)}%`
  }));
  const sparkleStyle = useAnimatedStyle(() => ({
    opacity: sparkle.value,
    transform: [{ scale: 0.7 + sparkle.value * 0.8 }, { rotate: `${sparkle.value * 24}deg` }]
  }));

  useEffect(() => {
    setExerciseIndex(initialIndex);
    setCompletedSets(0);
    setRestRemaining(0);
    setPaused(false);
    setIsComplete(false);
    setImageFailed(false);
  }, [initialIndex]);

  useEffect(() => {
    if (!restRemaining || paused) {
      return;
    }

    timerRef.current = setInterval(() => {
      setRestRemaining((current) => Math.max(current - 1, 0));
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [paused, restRemaining]);

  useEffect(() => {
    if (restRemaining === 0 && completedSets > 0 && !isComplete) {
      HapticService.selection();
    }
  }, [completedSets, isComplete, restRemaining]);

  if (!workout || !entry) {
    return (
      <AppScreen contentStyle={styles.screen}>
        <Header title={t("exerciseDetail.title")} onBack={() => navigation.navigate("Main", { screen: "Move" })} />
        <BlurView intensity={22} tint="dark" style={styles.statusCard}>
          <Text style={styles.statusTitle}>{t("exerciseDetail.notFound", { defaultValue: "Exercise not found" })}</Text>
          <Text style={styles.bodyText}>{t("exerciseDetail.returnToMove", { defaultValue: "Return to Move and choose another workout." })}</Text>
        </BlurView>
      </AppScreen>
    );
  }

  function completeSet() {
    if (!entry || restRemaining > 0 || isComplete) {
      return;
    }

    const nextCompleted = Math.min(completedSets + 1, entry.sets);
    setCompletedSets(nextCompleted);
    HapticService.success();
    SoundService.play("success");
    sparkle.value = withSequence(withTiming(1, { duration: 120 }), withSpring(0, { damping: 9, stiffness: 180 }));

    if (nextCompleted >= entry.sets) {
      setIsComplete(true);
      return;
    }

    setRestRemaining(entry.rest_seconds);
  }

  function skipRestOrExercise() {
    HapticService.warning();
    SoundService.play("tap");
    if (restRemaining > 0) {
      setRestRemaining(0);
      return;
    }

    if (nextEntry) {
      openEntry(exerciseIndex + 1);
    }
  }

  function togglePause() {
    HapticService.selection();
    setPaused((current) => !current);
  }

  function finish() {
    HapticService.impactLight();
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }

    navigation.navigate("WorkoutDetail", { routineId: workout?.id ?? route.params.routineId ?? workoutRoutines[0].id });
  }

  function openEntry(index: number) {
    setExerciseIndex(index);
    setCompletedSets(0);
    setRestRemaining(0);
    setPaused(false);
    setIsComplete(false);
    setImageFailed(false);
  }

  return (
    <AppScreen scroll={false} contentStyle={styles.fullScreen}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <Header title={workoutName} onBack={finish} />

        <View style={styles.progressContainer}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>{t("exerciseDetail.progress")}</Text>
            <Text style={styles.progressValue}>{t("exerciseDetail.exercisesCompleted", { completed: completedSets, total: entry.sets, defaultValue: `${completedSets}/${entry.sets} sets completed` })}</Text>
          </View>
          <View style={styles.progressBarTrack}>
            <Animated.View style={[styles.progressBarFill, progressStyle]} />
          </View>
        </View>

        <BlurView intensity={22} tint="dark" style={styles.exerciseCard}>
          <View style={styles.exerciseImageContainer}>
            {imageFailed ? (
              <LinearGradient colors={["rgba(108,60,225,0.72)", "rgba(10,10,26,0.44)", "rgba(71,214,255,0.38)"]} style={StyleSheet.absoluteFill} />
            ) : (
              <Image source={{ uri: entry.exercise.gif_url || fallbackImageUrl }} onError={() => setImageFailed(true)} style={styles.exerciseImage} />
            )}
            <LinearGradient colors={["rgba(10,10,26,0.02)", "rgba(10,10,26,0.86)"]} style={StyleSheet.absoluteFill} />
            <Animated.View pointerEvents="none" style={[styles.sparkle, sparkleStyle]}>
              <Sparkles color="#cebdff" size={42} />
            </Animated.View>
            <View style={styles.exerciseBadgeContainer}>
              <Badge label={getExerciseCategory(entry, i18n.language)} tone="primary" />
              <Badge label={entry.exercise.muscle_group[0] ? localizeMuscle(i18n.language, entry.exercise.muscle_group[0]) : localizeMuscle(i18n.language, "full_body")} tone="blue" />
              <Badge label={localizeEquipment(i18n.language, entry.exercise.equipment)} tone="neutral" />
            </View>
          </View>
          <View style={styles.exerciseInfo}>
            <Text style={styles.exerciseName}>{exerciseName}</Text>
            <Text style={styles.exerciseDescription}>{exerciseInstructions}</Text>
          </View>
        </BlurView>

        <BlurView intensity={20} tint="dark" style={styles.statsCard}>
          <View style={styles.statsRow}>
            <Stat label={t("exerciseDetail.sets")} value={`${entry.sets}`} />
            <Stat label={t("exerciseDetail.reps")} value={`${entry.reps}`} bordered />
            <Stat label={t("exerciseDetail.rest")} value={`${entry.rest_seconds}s`} bordered />
            <Stat label={t("exerciseDetail.lvl", { defaultValue: t("exerciseDetail.level") })} value={localizeDifficulty(i18n.language, workout.difficulty)} />
          </View>
        </BlurView>

        <View style={styles.timerGrid}>
          <BlurView intensity={20} tint="dark" style={styles.timerCard}>
            <RestTimer remaining={restRemaining || entry.rest_seconds} total={entry.rest_seconds} size={104} />
            <Text style={styles.timerLabel}>{restRemaining > 0 ? paused ? t("exerciseDetail.paused", { defaultValue: "Paused" }) : t("exerciseDetail.restTimer") : t("exerciseDetail.ready", { defaultValue: "Ready" })}</Text>
          </BlurView>

          <BlurView intensity={20} tint="dark" style={styles.setTrackerCard}>
            <SetTracker total={entry.sets} completed={completedSets} />
            <Text style={styles.setTrackerLabel}>{isComplete ? t("exerciseDetail.complete") : t("exerciseDetail.setInProgress", { set: Math.min(completedSets + 1, entry.sets), defaultValue: `Set ${Math.min(completedSets + 1, entry.sets)} in progress` })}</Text>
          </BlurView>
        </View>

        <BlurView intensity={20} tint="dark" style={styles.alsoWorksCard}>
          <View style={styles.sectionHeader}>
            <Target color="#47d6ff" size={17} />
            <Text style={styles.sectionTitle}>{t("exerciseDetail.alsoWorks")}</Text>
          </View>
          <View style={styles.tagRow}>
            {entry.exercise.muscle_group.map((muscle) => (
              <View key={muscle} style={styles.tag}>
                <Text style={styles.tagText}>{localizeMuscle(i18n.language, muscle)}</Text>
              </View>
            ))}
          </View>
        </BlurView>

        <BlurView intensity={20} tint="dark" style={styles.instructionsCard}>
          <View style={styles.sectionHeader}>
            <ClipboardList color="#cebdff" size={17} />
            <Text style={styles.sectionTitle}>{t("exerciseDetail.howToDo", { defaultValue: t("exerciseDetail.instructions") })}</Text>
          </View>
          {buildInstructions(entry, t, i18n.language).map((instruction, index) => (
            <View key={`${instruction}-${index}`} style={styles.instructionItem}>
              <View style={styles.instructionNumber}>
                <Text style={styles.instructionNumberText}>{index + 1}</Text>
              </View>
              <Text style={styles.instructionText}>{instruction}</Text>
            </View>
          ))}
        </BlurView>

        {nextEntry ? (
          <Pressable accessibilityRole="button" onPress={() => openEntry(exerciseIndex + 1)} style={({ pressed }) => [pressed && styles.pressed]}>
            <BlurView intensity={20} tint="dark" style={styles.nextExerciseCard}>
              <View style={styles.nextExerciseImage}>
                <LinearGradient colors={["rgba(108,60,225,0.62)", "rgba(71,214,255,0.34)"]} style={StyleSheet.absoluteFill} />
                <Dumbbell color="#ffffff" size={24} />
              </View>
              <View style={styles.nextExerciseInfo}>
                <Text style={styles.nextExerciseLabel}>{t("exerciseDetail.nextExercise")}: {localizeExerciseName(i18n.language, nextEntry.exercise.id, nextEntry.exercise.name)}</Text>
                <Text style={styles.nextExerciseDetail}>{nextEntry.sets} {t("exerciseDetail.sets").toLowerCase()} - {nextEntry.reps} {t("exerciseDetail.reps").toLowerCase()}</Text>
              </View>
              <SkipForward color="#cbc3d7" size={20} />
            </BlurView>
          </Pressable>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable accessibilityRole="button" disabled={restRemaining > 0 || isComplete} onPress={completeSet} style={({ pressed }) => [styles.completeButton, (restRemaining > 0 || isComplete) && styles.disabledButton, pressed && styles.pressed]}>
          <LinearGradient colors={["#6c3ce1", "#4a00e0"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.completeGradient}>
            <Text style={styles.completeText}>{isComplete ? t("exerciseDetail.complete") : restRemaining > 0 ? t("exerciseDetail.resting", { defaultValue: "Resting..." }) : t("exerciseDetail.completeSet")}</Text>
            <Check color="#ffffff" size={20} strokeWidth={3} />
          </LinearGradient>
        </Pressable>

        <View style={styles.footerActions}>
          <FooterAction icon={paused ? Play : Pause} label={paused ? t("exerciseDetail.resume", { defaultValue: "Resume" }) : t("exerciseDetail.pause")} onPress={togglePause} />
          <FooterAction icon={SkipForward} label={restRemaining > 0 ? t("exerciseDetail.skipRest", { defaultValue: "Skip Rest" }) : t("exerciseDetail.skip")} onPress={skipRestOrExercise} disabled={!restRemaining && !nextEntry} />
          <FooterAction icon={Square} label={t("exerciseDetail.finish")} onPress={finish} />
        </View>
      </View>
    </AppScreen>
  );
}

function Header({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <View style={styles.header}>
      <Pressable accessibilityRole="button" onPress={onBack} style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
        <ChevronLeft color="#cebdff" size={24} />
      </Pressable>
      <Text numberOfLines={1} style={styles.headerTitle}>{title}</Text>
      <View style={styles.headerRight}>
        <Pressable accessibilityRole="button" onPress={() => HapticService.selection()} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
          <Heart color="#cbc3d7" size={20} />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => HapticService.selection()} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
          <Settings color="#cbc3d7" size={20} />
        </Pressable>
      </View>
    </View>
  );
}

function Badge({ label, tone }: { label: string; tone: "primary" | "blue" | "neutral" }) {
  return (
    <View style={[styles.exerciseBadge, tone === "blue" && styles.exerciseBadgeBlue, tone === "neutral" && styles.exerciseBadgeNeutral]}>
      <Text style={styles.exerciseBadgeText}>{label}</Text>
    </View>
  );
}

function Stat({ label, value, bordered }: { label: string; value: string; bordered?: boolean }) {
  return (
    <View style={[styles.statItem, bordered && styles.statBorder]}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function FooterAction({ icon: Icon, label, onPress, disabled }: { icon: typeof Pause; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.footerAction, disabled && styles.footerActionDisabled, pressed && styles.pressed]}>
      <Icon color="#cbc3d7" size={16} />
      <Text style={styles.footerActionText}>{label}</Text>
    </Pressable>
  );
}

function getInitialExerciseIndex(workout?: WorkoutDetails, exerciseId?: string, exerciseIndex?: number) {
  if (!workout) {
    return 0;
  }

  if (typeof exerciseIndex === "number" && exerciseIndex >= 0 && exerciseIndex < workout.exercises.length) {
    return exerciseIndex;
  }

  const foundIndex = workout.exercises.findIndex((entry) => entry.exercise.id === exerciseId || entry.exercise_id === exerciseId);
  return foundIndex >= 0 ? foundIndex : 0;
}

function resolveWorkout(routineId?: string, exerciseId?: string) {
  if (routineId) {
    const workout = getWorkoutDetails(routineId);
    if (workout) {
      return workout;
    }
  }

  if (exerciseId) {
    const routine = workoutRoutines.find((candidate) => candidate.exercises.some((entry) => entry.exercise_id === exerciseId));
    if (routine) {
      return getWorkoutDetails(routine.id);
    }
  }

  return getWorkoutDetails(workoutRoutines[0].id);
}

function getExerciseCategory(entry: WorkoutExerciseDetail, language: string) {
  if (entry.exercise.muscle_group.includes("cardio")) {
    return localizeExerciseCategory(language, "cardio");
  }

  if (entry.exercise.equipment === "bodyweight") {
    return localizeExerciseCategory(language, "bodyOnly");
  }

  return localizeExerciseCategory(language, "strength");
}

function buildInstructions(entry: WorkoutExerciseDetail, t: ReturnType<typeof useTranslation>["t"], language: string) {
  return [
    t("exerciseDetail.instructionPrepare", { defaultValue: "Set your position and brace your core before the first rep." }),
    localizeExerciseInstructions(language, entry.exercise.id, entry.exercise.instructions),
    t("exerciseDetail.instructionComplete", {
      reps: entry.reps,
      rest: entry.rest_seconds,
      defaultValue: "Complete {{reps}} controlled reps, then rest for {{rest}} seconds."
    }),
    t("exerciseDetail.instructionSafety", { defaultValue: "Stop if you feel sharp pain and choose a lighter movement if needed." })
  ];
}

const styles = StyleSheet.create({
  fullScreen: {
    paddingHorizontal: 0
  },
  screen: {
    gap: 16
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 190
  },
  header: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingTop: 10,
    paddingBottom: 14
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  headerTitle: {
    flex: 1,
    color: "#e7e0ee",
    fontSize: 18,
    fontWeight: "800",
    lineHeight: 24
  },
  headerRight: {
    flexDirection: "row",
    gap: 10
  },
  headerButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999
  },
  progressContainer: {
    marginBottom: 16
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 8
  },
  progressLabel: {
    color: "#cbc3d7",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: 16,
    textTransform: "uppercase"
  },
  progressValue: {
    color: "#cebdff",
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16
  },
  progressBarTrack: {
    height: 5,
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.08)"
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: "#cebdff"
  },
  exerciseCard: {
    overflow: "hidden",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  exerciseImageContainer: {
    position: "relative",
    minHeight: 220,
    overflow: "hidden"
  },
  exerciseImage: {
    width: "100%",
    height: "100%"
  },
  sparkle: {
    position: "absolute",
    right: 24,
    bottom: 24
  },
  exerciseBadgeContainer: {
    position: "absolute",
    top: 16,
    left: 16,
    right: 16,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  exerciseBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: "rgba(206,189,255,0.35)",
    borderRadius: 999,
    backgroundColor: "rgba(20,18,27,0.48)"
  },
  exerciseBadgeBlue: {
    borderColor: "rgba(71,214,255,0.34)"
  },
  exerciseBadgeNeutral: {
    borderColor: "rgba(255,255,255,0.12)"
  },
  exerciseBadgeText: {
    color: "#e7e0ee",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  exerciseInfo: {
    gap: 5,
    padding: 16
  },
  exerciseName: {
    color: "#e7e0ee",
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 34
  },
  exerciseDescription: {
    color: "#cbc3d7",
    fontSize: 14,
    lineHeight: 21
  },
  statsCard: {
    overflow: "hidden",
    marginBottom: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-around"
  },
  statItem: {
    flex: 1,
    alignItems: "center",
    gap: 4
  },
  statBorder: {
    borderLeftWidth: 1,
    borderLeftColor: "rgba(255,255,255,0.1)"
  },
  statLabel: {
    color: "rgba(255,255,255,0.45)",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: 16,
    textTransform: "uppercase"
  },
  statValue: {
    color: "#cebdff",
    fontSize: 24,
    fontWeight: "800",
    lineHeight: 30,
    textTransform: "capitalize"
  },
  timerGrid: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 16
  },
  timerCard: {
    flex: 1,
    alignItems: "center",
    gap: 8,
    overflow: "hidden",
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  timerLabel: {
    color: "#cbc3d7",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: 16,
    textTransform: "uppercase"
  },
  setTrackerCard: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    overflow: "hidden",
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  setTrackerLabel: {
    color: "#e7e0ee",
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 20,
    textAlign: "center"
  },
  alsoWorksCard: {
    gap: 13,
    overflow: "hidden",
    marginBottom: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  instructionsCard: {
    gap: 13,
    overflow: "hidden",
    marginBottom: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  sectionTitle: {
    color: "#cbc3d7",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: 16,
    textTransform: "uppercase"
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  tag: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.04)"
  },
  tagText: {
    color: "#e7e0ee",
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 18,
    textTransform: "capitalize"
  },
  instructionItem: {
    flexDirection: "row",
    gap: 14
  },
  instructionNumber: {
    width: 26,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: "rgba(108,60,225,0.22)"
  },
  instructionNumberText: {
    color: "#cebdff",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  instructionText: {
    flex: 1,
    color: "#cbc3d7",
    fontSize: 14,
    lineHeight: 20
  },
  nextExerciseCard: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    overflow: "hidden",
    marginBottom: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  nextExerciseImage: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: 12
  },
  nextExerciseInfo: {
    flex: 1,
    minWidth: 0
  },
  nextExerciseLabel: {
    color: "#cebdff",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: 16,
    textTransform: "uppercase"
  },
  nextExerciseDetail: {
    color: "#e7e0ee",
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 20
  },
  footer: {
    position: "absolute",
    right: 0,
    bottom: 0,
    left: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.06)",
    backgroundColor: "rgba(10,10,26,0.94)"
  },
  completeButton: {
    height: 64,
    overflow: "hidden",
    marginBottom: 12,
    borderRadius: 16,
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 8
  },
  completeGradient: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  completeText: {
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "800",
    lineHeight: 26
  },
  disabledButton: {
    opacity: 0.58
  },
  footerActions: {
    flexDirection: "row",
    gap: 8
  },
  footerAction: {
    flex: 1,
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  footerActionDisabled: {
    opacity: 0.45
  },
  footerActionText: {
    color: "#cbc3d7",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.4,
    lineHeight: 15,
    textTransform: "uppercase"
  },
  statusCard: {
    gap: 8,
    padding: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  statusTitle: {
    color: "#e7e0ee",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 26
  },
  bodyText: {
    color: "#cbc3d7",
    fontSize: 14,
    lineHeight: 20
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.985 }]
  }
});
