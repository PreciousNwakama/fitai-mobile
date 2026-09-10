import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RouteProp } from "@react-navigation/native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { BlurView } from "expo-blur";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Check, ChevronLeft, ClipboardList, Dumbbell, Heart, Pause, Play, SkipForward, Sparkles, Square, Star, Target } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { useTranslation } from "react-i18next";

import { AppScreen } from "../components";
import { EducationInfoButton, type EducationTerm } from "../components/education";
import { useAuth } from "../data/auth";
import { RestTimer, SetTracker } from "../components/workouts";
import type { RootStackParamList } from "../navigation";
import { exerciseService, type DatasetExercise } from "../services/ExerciseService";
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
const detailGradient = ["#6B38D4", "#8B5CF6"] as const;
const completeGradient = ["#10B981", "#059669"] as const;

export function ExerciseDetailScreen() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "ExerciseDetail">>();
  const workout = useMemo(
    () => resolveWorkout(route.params.routineId, route.params.exerciseId),
    [route.params.exerciseId, route.params.routineId]
  );
  const shouldLoadDatasetExercise = Boolean(route.params.exerciseId && !workout);
  const initialIndex = useMemo(() => getInitialExerciseIndex(workout, route.params.exerciseId, route.params.exerciseIndex), [route.params.exerciseId, route.params.exerciseIndex, workout]);
  const [exerciseIndex, setExerciseIndex] = useState(initialIndex);
  const [completedSets, setCompletedSets] = useState(0);
  const [restRemaining, setRestRemaining] = useState(0);
  const [paused, setPaused] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [routineFavorited, setRoutineFavorited] = useState(false);
  const [routineStarred, setRoutineStarred] = useState(false);
  const [datasetExercise, setDatasetExercise] = useState<DatasetExercise | undefined>();
  const [datasetLoading, setDatasetLoading] = useState(shouldLoadDatasetExercise);
  const [datasetError, setDatasetError] = useState<string | undefined>();
  const sparkle = useSharedValue(0);
  const markSaving = useRef(false);
  const onBack = () => navigation.canGoBack() ? navigation.goBack() : navigation.navigate("Main", { screen: "Move" });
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
  }, [initialIndex, workout?.id]);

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

  useEffect(() => {
    let active = true;

    async function loadRoutineMarks() {
      if (!user || !entry?.exercise.id) {
        return;
      }

      const marks = await exerciseService.getExerciseMarks(user.id, entry.exercise.id);
      if (active) {
        setRoutineFavorited(marks.favorited);
        setRoutineStarred(marks.starred);
      }
    }

    void loadRoutineMarks().catch(() => {});

    return () => {
      active = false;
    };
  }, [entry?.exercise.id, user]);

  useEffect(() => {
    let active = true;

    async function loadDatasetExercise() {
      if (!route.params.exerciseId || !shouldLoadDatasetExercise) {
        setDatasetExercise(undefined);
        setDatasetLoading(false);
        return;
      }

      setDatasetExercise(undefined);
      setDatasetLoading(true);
      setDatasetError(undefined);
      try {
        const exercise = await exerciseService.getExerciseDetails(route.params.exerciseId);
        if (active) {
          setDatasetExercise(exercise);
        }
      } catch (error) {
        if (active) {
          setDatasetError(error instanceof Error ? error.message : t("exerciseDetail.notFound", { defaultValue: "Exercise not found" }));
        }
      } finally {
        if (active) {
          setDatasetLoading(false);
        }
      }
    }

    void loadDatasetExercise();

    return () => {
      active = false;
    };
  }, [route.params.exerciseId, shouldLoadDatasetExercise, t]);

  if (!workout || !entry) {
    if (datasetLoading) {
      return (
        <AppScreen contentStyle={styles.screen}>
          <Header title={t("exerciseDetail.title")} onBack={onBack} />
          <BlurView intensity={22} tint="light" style={styles.statusCard}>
            <ActivityIndicator color="#6B38D4" />
            <Text style={styles.statusTitle}>{t("move.loadingExercises", { defaultValue: "Loading exercises..." })}</Text>
          </BlurView>
        </AppScreen>
      );
    }

    if (datasetExercise) {
      return (
        <DatasetExerciseDetail
          key={datasetExercise.id}
          exercise={datasetExercise}
          onBack={onBack}
          onOpenExercise={(exerciseId) => navigation.replace("ExerciseDetail", { exerciseId })}
        />
      );
    }

    return (
      <AppScreen contentStyle={styles.screen}>
        <Header title={t("exerciseDetail.title")} onBack={onBack} />
        <BlurView intensity={22} tint="light" style={styles.statusCard}>
          <Text style={styles.statusTitle}>{t("exerciseDetail.notFound", { defaultValue: "Exercise not found" })}</Text>
          <Text style={styles.bodyText}>{datasetError ?? t("exerciseDetail.returnToMove", { defaultValue: "Return to Move and choose another workout." })}</Text>
        </BlurView>
      </AppScreen>
    );
  }

  function completeSet() {
    if (!entry || paused || restRemaining > 0 || isComplete) {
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
    if (paused) return;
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

  async function toggleRoutineFavorite() {
    const exerciseId = entry?.exercise.id;
    if (!user || !exerciseId) {
      Alert.alert(t("common.error"), t("exerciseDetail.signInToSave", { defaultValue: "Sign in to save your exercises." }));
      return;
    }
    if (markSaving.current) return;
    markSaving.current = true;
    try {
      const marks = await exerciseService.toggleFavorite(user.id, exerciseId);
      setRoutineFavorited(marks.favorited);
      setRoutineStarred(marks.starred);
      HapticService.selection();
    } catch {
      Alert.alert(t("common.error"), t("exerciseDetail.saveFailed", { defaultValue: "Could not save your exercise. Please try again." }));
    } finally { markSaving.current = false; }
  }

  async function toggleRoutineStar() {
    const exerciseId = entry?.exercise.id;
    if (!user || !exerciseId) {
      Alert.alert(t("common.error"), t("exerciseDetail.signInToSave", { defaultValue: "Sign in to save your exercises." }));
      return;
    }
    if (markSaving.current) return;
    markSaving.current = true;
    try {
      const marks = await exerciseService.toggleStar(user.id, exerciseId);
      setRoutineFavorited(marks.favorited);
      setRoutineStarred(marks.starred);
      HapticService.selection();
    } catch {
      Alert.alert(t("common.error"), t("exerciseDetail.saveFailed", { defaultValue: "Could not save your exercise. Please try again." }));
    } finally { markSaving.current = false; }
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
        <Header
          title={workoutName}
          onBack={finish}
          favoriteActive={routineFavorited}
          starredActive={routineStarred}
          onToggleFavorite={toggleRoutineFavorite}
          onToggleStar={toggleRoutineStar}
        />

        <View style={styles.progressContainer}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>{t("exerciseDetail.progress")}</Text>
            <Text style={styles.progressValue}>{t("exerciseDetail.exercisesCompleted", { completed: completedSets, total: entry.sets, defaultValue: `${completedSets}/${entry.sets} sets completed` })}</Text>
          </View>
          <View style={styles.progressBarTrack}>
            <Animated.View style={[styles.progressBarFill, progressStyle]} />
          </View>
        </View>

        <BlurView intensity={22} tint="light" style={styles.exerciseCard}>
          <View style={styles.exerciseImageContainer}>
            {imageFailed || !entry.exercise.gif_url ? (
              <View style={styles.mediaFallback}><Dumbbell color="#6B38D4" size={40} /><Text style={styles.bodyText}>{t("exerciseDetail.mediaUnavailable", { defaultValue: "Demonstration unavailable" })}</Text></View>
            ) : (
              <Image source={{ uri: entry.exercise.gif_url || fallbackImageUrl }} onError={() => setImageFailed(true)} style={styles.exerciseImage} />
            )}
            <Animated.View pointerEvents="none" style={[styles.sparkle, sparkleStyle]}>
              <Sparkles color="#8B5CF6" size={42} />
            </Animated.View>
            <View style={styles.exerciseBadgeContainer}>
              <Badge label={getExerciseCategory(entry, i18n.language)} tone="primary" />
              <Badge label={entry.exercise.muscle_group[0] ? localizeMuscle(i18n.language, entry.exercise.muscle_group[0]) : localizeMuscle(i18n.language, "full_body")} tone="blue" />
              <Badge label={localizeEquipment(i18n.language, entry.exercise.equipment)} tone="neutral" />
            </View>
          </View>
        </BlurView>
        <BlurView intensity={18} tint="light" style={styles.exerciseInfoCard}>
          <Text numberOfLines={2} style={styles.exerciseName}>{exerciseName}</Text>
          <Text numberOfLines={2} style={styles.exerciseDescription}>{exerciseInstructions}</Text>
        </BlurView>

        <BlurView intensity={20} tint="light" style={styles.statsCard}>
          <View style={styles.statsRow}>
            <Stat label={t("exerciseDetail.sets")} value={`${entry.sets}`} educationTerm="sets" />
            <Stat label={t("exerciseDetail.reps")} value={`${entry.reps}`} bordered educationTerm="reps" />
            <Stat label={t("exerciseDetail.rest")} value={`${entry.rest_seconds}s`} bordered educationTerm="rest" />
            <Stat label={t("exerciseDetail.lvl", { defaultValue: t("exerciseDetail.level") })} value={localizeDifficulty(i18n.language, workout.difficulty)} educationTerm="level" />
          </View>
        </BlurView>

        <View style={styles.timerGrid}>
          <BlurView intensity={20} tint="light" style={styles.timerCard}>
            <RestTimer remaining={restRemaining || entry.rest_seconds} total={entry.rest_seconds} size={104} />
            <Text style={styles.timerLabel}>{restRemaining > 0 ? paused ? t("exerciseDetail.paused", { defaultValue: "Paused" }) : t("exerciseDetail.restTimer") : t("exerciseDetail.ready", { defaultValue: "Ready" })}</Text>
          </BlurView>

          <BlurView intensity={20} tint="light" style={styles.setTrackerCard}>
            <SetTracker total={entry.sets} completed={completedSets} />
            <Text style={styles.setTrackerLabel}>{isComplete ? t("exerciseDetail.complete") : t("exerciseDetail.setInProgress", { set: Math.min(completedSets + 1, entry.sets), defaultValue: `Set ${Math.min(completedSets + 1, entry.sets)} in progress` })}</Text>
          </BlurView>
        </View>

        <BlurView intensity={20} tint="light" style={styles.alsoWorksCard}>
          <View style={styles.sectionHeader}>
            <Target color="#6B38D4" size={17} />
            <Text style={styles.sectionTitle}>{t("exerciseDetail.alsoWorks")}</Text>
            <EducationInfoButton term="targetMuscles" label={t("exerciseDetail.alsoWorks")} compact />
          </View>
          <View style={styles.tagRow}>
            {entry.exercise.muscle_group.map((muscle) => (
              <View key={muscle} style={styles.tag}>
                <Text style={styles.tagText}>{localizeMuscle(i18n.language, muscle)}</Text>
              </View>
            ))}
          </View>
        </BlurView>

        <BlurView intensity={20} tint="light" style={styles.instructionsCard}>
          <View style={styles.sectionHeader}>
            <ClipboardList color="#8B5CF6" size={17} />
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
            <BlurView intensity={20} tint="light" style={styles.nextExerciseCard}>
              <View style={styles.nextExerciseImage}>
                <LinearGradient colors={["rgba(107,56,212,0.86)", "rgba(139,92,246,0.74)"]} style={StyleSheet.absoluteFill} />
                <Dumbbell color="#ffffff" size={24} />
              </View>
              <View style={styles.nextExerciseInfo}>
                <Text style={styles.nextExerciseLabel}>{t("exerciseDetail.nextExercise")}: {localizeExerciseName(i18n.language, nextEntry.exercise.id, nextEntry.exercise.name)}</Text>
                <Text style={styles.nextExerciseDetail}>{nextEntry.sets} {t("exerciseDetail.sets").toLowerCase()} - {nextEntry.reps} {t("exerciseDetail.reps").toLowerCase()}</Text>
              </View>
              <SkipForward color="#494454" size={20} />
            </BlurView>
          </Pressable>
        ) : null}
      <View style={styles.footer}>
        <Pressable accessibilityRole="button" disabled={paused || restRemaining > 0} onPress={isComplete ? () => nextEntry ? openEntry(exerciseIndex + 1) : finish() : completeSet} style={({ pressed }) => [styles.completeButton, (paused || restRemaining > 0) && styles.disabledButton, pressed && styles.pressed]}>
          <LinearGradient colors={detailGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.completeGradient}>
            <Text style={styles.completeText}>{isComplete ? (nextEntry ? t("exerciseDetail.nextExercise") : t("exerciseDetail.finish")) : paused ? t("exerciseDetail.paused", { defaultValue: "Paused" }) : restRemaining > 0 ? t("exerciseDetail.resting", { defaultValue: "Resting..." }) : t("exerciseDetail.completeSet")}</Text>
            <Check color="#ffffff" size={20} strokeWidth={3} />
          </LinearGradient>
        </Pressable>

        <View style={styles.footerActions}>
          <FooterAction icon={paused ? Play : Pause} label={paused ? t("exerciseDetail.resume", { defaultValue: "Resume" }) : t("exerciseDetail.pause")} onPress={togglePause} disabled={isComplete} />
          <FooterAction icon={SkipForward} label={restRemaining > 0 ? t("exerciseDetail.skipRest", { defaultValue: "Skip Rest" }) : t("exerciseDetail.skip")} onPress={skipRestOrExercise} disabled={paused || (!restRemaining && !nextEntry)} />
          <FooterAction icon={Square} label={t("exerciseDetail.finish")} onPress={finish} />
        </View>
      </View>
      </ScrollView>
    </AppScreen>
  );
}

function DatasetExerciseDetail({ exercise, onBack, onOpenExercise }: { exercise: DatasetExercise; onBack: () => void; onOpenExercise: (exerciseId: string) => void }) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [imageFailed, setImageFailed] = useState(false);
  const [favorited, setFavorited] = useState(false);
  const [starred, setStarred] = useState(false);
  const [workoutActive, setWorkoutActive] = useState(false);
  const [completedSets, setCompletedSets] = useState(0);
  const [restRemaining, setRestRemaining] = useState(0);
  const [paused, setPaused] = useState(false);
  const markSaving = useRef(false);
  const [nextExercise, setNextExercise] = useState<DatasetExercise | undefined>();
  const mediaUrl = exercise.gifUrl || exercise.imageUrl;
  const instructions = buildDatasetInstructions(exercise, i18n.language);
  const targetMuscles = buildTargetMuscles(exercise);
  const sets = exercise.difficulty === "advanced" ? 4 : 3;
  const reps = exercise.difficulty === "beginner" ? 12 : 15;
  const rest = exercise.difficulty === "advanced" ? 75 : 60;
  const workoutComplete = completedSets >= sets;

  useEffect(() => {
    let active = true;

    async function loadMarks() {
      if (!user) {
        return;
      }

      const marks = await exerciseService.getExerciseMarks(user.id, exercise.id);
      if (active) {
        setFavorited(marks.favorited);
        setStarred(marks.starred);
      }
    }

    void loadMarks().catch(() => {});

    return () => {
      active = false;
    };
  }, [exercise.id, user]);

  useEffect(() => {
    if (!workoutActive || paused || restRemaining <= 0) {
      return;
    }

    const timer = setInterval(() => {
      setRestRemaining((current) => Math.max(current - 1, 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [paused, restRemaining, workoutActive]);

  useEffect(() => {
    if (workoutActive && restRemaining === 0 && completedSets > 0 && !workoutComplete) {
      HapticService.selection();
    }
  }, [completedSets, restRemaining, workoutActive, workoutComplete]);

  useEffect(() => {
    let active = true;

    async function loadNextExercise() {
      const related = await exerciseService.getExercisesWithFilters({
        workoutType: exercise.workoutType,
        difficulty: exercise.difficulty,
        limit: 80
      });
      const currentIndex = related.findIndex((candidate) => candidate.id === exercise.id);
      const next = related[currentIndex >= 0 ? (currentIndex + 1) % related.length : 0];
      if (active) {
        setNextExercise(next?.id === exercise.id ? undefined : next);
      }
    }

    void loadNextExercise().catch(() => setNextExercise(undefined));

    return () => {
      active = false;
    };
  }, [exercise.difficulty, exercise.id, exercise.workoutType]);

  async function toggleFavorite() {
    const exerciseId = exercise.id;
    if (!user || !exerciseId) {
      Alert.alert(t("common.error"), t("exerciseDetail.signInToSave", { defaultValue: "Sign in to save your exercises." }));
      return;
    }
    if (markSaving.current) return;
    markSaving.current = true;
    try {
      const marks = await exerciseService.toggleFavorite(user.id, exerciseId);
      setFavorited(marks.favorited);
      setStarred(marks.starred);
      HapticService.selection();
    } catch {
      Alert.alert(t("common.error"), t("exerciseDetail.saveFailed", { defaultValue: "Could not save your exercise. Please try again." }));
    } finally { markSaving.current = false; }
  }

  async function toggleStar() {
    const exerciseId = exercise.id;
    if (!user || !exerciseId) {
      Alert.alert(t("common.error"), t("exerciseDetail.signInToSave", { defaultValue: "Sign in to save your exercises." }));
      return;
    }
    if (markSaving.current) return;
    markSaving.current = true;
    try {
      const marks = await exerciseService.toggleStar(user.id, exerciseId);
      setFavorited(marks.favorited);
      setStarred(marks.starred);
      HapticService.selection();
    } catch {
      Alert.alert(t("common.error"), t("exerciseDetail.saveFailed", { defaultValue: "Could not save your exercise. Please try again." }));
    } finally { markSaving.current = false; }
  }

  function startWorkout() {
    HapticService.impactMedium();
    SoundService.play("open");
    setWorkoutActive(true);
    setCompletedSets(0);
    setRestRemaining(0);
    setPaused(false);
  }

  function completeSet() {
    if (!workoutActive || paused || restRemaining > 0 || workoutComplete) {
      return;
    }

    const nextCompleted = Math.min(completedSets + 1, sets);
    setCompletedSets(nextCompleted);
    HapticService.success();
    SoundService.play("success");

    if (nextCompleted >= sets) {
      setRestRemaining(0);
      Alert.alert(
        t("exerciseDetail.workoutCompleteTitle", { defaultValue: "Workout Complete" }),
        t("exerciseDetail.workoutCompleteMessage", { defaultValue: "Great job. You completed all sets." })
      );
      return;
    }

    setRestRemaining(rest);
  }

  function skip() {
    if (paused || workoutComplete) return;
    HapticService.warning();
    SoundService.play("tap");
    if (restRemaining > 0) {
      setRestRemaining(0);
      return;
    }

    openNextWorkout();
  }

  function togglePause() {
    HapticService.selection();
    setPaused((current) => !current);
  }

  function finishWorkout() {
    HapticService.impactLight();
    setWorkoutActive(false);
    setRestRemaining(0);
    setPaused(false);
    onBack();
  }

  function openNextWorkout() {
    HapticService.impactLight();
    SoundService.play("open");
    setWorkoutActive(false);
    setCompletedSets(0);
    setRestRemaining(0);
    setPaused(false);

    if (nextExercise) {
      onOpenExercise(nextExercise.id);
      return;
    }

    onBack();
  }

  return (
    <AppScreen scroll={false} contentStyle={styles.fullScreen}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.datasetScrollContent}>
        <Header
          title={t("exerciseDetail.title")}
          onBack={finishWorkout}
          favoriteActive={favorited}
          starredActive={starred}
          onToggleFavorite={toggleFavorite}
          onToggleStar={toggleStar}
        />

        <BlurView intensity={24} tint="light" style={styles.datasetHeroCard}>
          <View style={styles.datasetHeroImageContainer}>
            {imageFailed || !mediaUrl ? (
              <View style={styles.mediaFallback}><Dumbbell color="#6B38D4" size={40} /><Text style={styles.bodyText}>{t("exerciseDetail.mediaUnavailable", { defaultValue: "Demonstration unavailable" })}</Text></View>
            ) : (
              <Image source={{ uri: mediaUrl }} contentFit="contain" onError={() => setImageFailed(true)} style={styles.datasetHeroImage} />
            )}
          </View>
        </BlurView>
        <BlurView intensity={18} tint="light" style={styles.datasetTitleCard}>
          <Text style={styles.datasetHeroTitle}>{exercise.name}</Text>
          <Text style={styles.datasetHeroSubtitle}>{formatDatasetLabel(exercise.equipment)} ? {formatDatasetLabel(exercise.difficulty)}</Text>
          <View style={styles.tagRow}><Badge label={formatDatasetLabel(exercise.bodyPart ?? exercise.category)} tone="primary" /><Badge label={formatDatasetLabel(exercise.workoutType)} tone="neutral" /></View>
        </BlurView>

        {workoutActive ? (
          <>
            <View style={styles.progressContainer}>
              <View style={styles.progressHeader}>
                <Text style={styles.progressLabel}>{t("exerciseDetail.progress")}</Text>
                <Text style={styles.progressValue}>{t("exerciseDetail.exercisesCompleted", { completed: completedSets, total: sets, defaultValue: `${completedSets}/${sets} sets completed` })}</Text>
              </View>
              <View style={styles.progressBarTrack}>
                <View style={[styles.progressBarFillStatic, { width: `${Math.min((completedSets / sets) * 100, 100)}%` }]} />
              </View>
            </View>

            <View style={styles.timerGrid}>
              <BlurView intensity={20} tint="light" style={styles.timerCard}>
                <RestTimer remaining={restRemaining || rest} total={rest} size={104} />
                <Text style={styles.timerLabel}>{restRemaining > 0 ? paused ? t("exerciseDetail.paused", { defaultValue: "Paused" }) : t("exerciseDetail.restTimer") : t("exerciseDetail.ready", { defaultValue: "Ready" })}</Text>
              </BlurView>

              <BlurView intensity={20} tint="light" style={styles.setTrackerCard}>
                <SetTracker total={sets} completed={completedSets} />
                <Text style={styles.setTrackerLabel}>{workoutComplete ? t("exerciseDetail.complete") : t("exerciseDetail.setInProgress", { set: Math.min(completedSets + 1, sets), defaultValue: `Set ${Math.min(completedSets + 1, sets)} in progress` })}</Text>
              </BlurView>
            </View>

            <BlurView intensity={20} tint="light" style={styles.statsCard}>
              <View style={styles.statsRow}>
                <Stat label={t("exerciseDetail.sets")} value={`${sets}`} educationTerm="sets" />
                <Stat label={t("exerciseDetail.reps")} value={`${reps}`} bordered educationTerm="reps" />
                <Stat label={t("exerciseDetail.rest")} value={`${restRemaining || rest}s`} bordered educationTerm="rest" />
                <Stat label={t("exerciseDetail.level")} value={formatDatasetLabel(exercise.difficulty)} educationTerm="level" />
              </View>
            </BlurView>

            <Pressable accessibilityRole="button" disabled={paused || restRemaining > 0} onPress={workoutComplete ? openNextWorkout : completeSet} style={({ pressed }) => [styles.datasetStartButton, (paused || restRemaining > 0) && styles.disabledButton, pressed && styles.pressed]}>
              <LinearGradient colors={workoutComplete ? completeGradient : detailGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.datasetStartGradient}>
                {workoutComplete ? <SkipForward color="#ffffff" size={19} strokeWidth={3} /> : <Check color="#ffffff" size={19} strokeWidth={3} />}
                <Text style={styles.datasetStartText}>{workoutComplete ? (nextExercise ? t("exerciseDetail.nextExercise") : t("exerciseDetail.finish")) : paused ? t("exerciseDetail.paused", { defaultValue: "Paused" }) : restRemaining > 0 ? t("exerciseDetail.resting", { defaultValue: "Resting..." }) : t("exerciseDetail.completeSet")}</Text>
              </LinearGradient>
            </Pressable>

            <View style={styles.footerActionsInline}>
              <FooterAction icon={paused ? Play : Pause} label={paused ? t("exerciseDetail.resume", { defaultValue: "Resume" }) : t("exerciseDetail.pause")} onPress={togglePause} />
              <FooterAction icon={SkipForward} label={restRemaining > 0 ? t("exerciseDetail.skipRest", { defaultValue: "Skip Rest" }) : t("exerciseDetail.skip")} onPress={skip} disabled={paused || workoutComplete} />
              <FooterAction icon={Square} label={t("exerciseDetail.finish")} onPress={finishWorkout} />
            </View>
          </>
        ) : null}

        {!workoutActive ? <Text style={[styles.sectionTitle, { marginBottom: 12 }]}>{t("exerciseDetail.suggestedSession", { defaultValue: "Suggested session" })}</Text> : null}
        {!workoutActive ? (
          <BlurView intensity={20} tint="light" style={styles.statsCard}>
            <View style={styles.statsRow}>
              <Stat label={t("exerciseDetail.sets")} value={`${sets}`} educationTerm="sets" />
              <Stat label={t("exerciseDetail.reps")} value={`${reps}`} bordered educationTerm="reps" />
              <Stat label={t("exerciseDetail.rest")} value={`${rest}s`} bordered educationTerm="rest" />
              <Stat label={t("exerciseDetail.level")} value={formatDatasetLabel(exercise.difficulty)} educationTerm="level" />
            </View>
          </BlurView>
        ) : null}

        {!workoutActive ? (
          <Pressable accessibilityRole="button" onPress={startWorkout} style={({ pressed }) => [styles.datasetStartButton, pressed && styles.pressed]}>
            <LinearGradient colors={detailGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.datasetStartGradient}>
              <Play color="#ffffff" size={19} fill="#ffffff" />
              <Text style={styles.datasetStartText}>{t("exerciseDetail.startWorkout", { defaultValue: "Start Workout" })}</Text>
            </LinearGradient>
          </Pressable>
        ) : null}
        <BlurView intensity={20} tint="light" style={styles.alsoWorksCard}>
          <View style={styles.sectionHeader}>
            <Target color="#6B38D4" size={17} />
            <Text style={styles.sectionTitle}>{t("exerciseDetail.targetMuscles", { defaultValue: "Target Muscles" })}</Text>
            <EducationInfoButton term="targetMuscles" label={t("exerciseDetail.targetMuscles", { defaultValue: "Target Muscles" })} compact />
          </View>
          <View style={styles.tagRow}>
            {targetMuscles.map((muscle) => (
              <View key={muscle} style={styles.tag}>
                <Text style={styles.tagText}>{formatDatasetLabel(muscle)}</Text>
              </View>
            ))}
          </View>
        </BlurView>

        <BlurView intensity={20} tint="light" style={styles.instructionsCard}>
          <View style={styles.sectionHeader}>
            <ClipboardList color="#8B5CF6" size={17} />
            <Text style={styles.sectionTitle}>{t("exerciseDetail.instructions", { defaultValue: "Instructions" })}</Text>
          </View>
          {instructions.map((instruction, index) => (
            <View key={`${instruction}-${index}`} style={styles.instructionItem}>
              <View style={styles.instructionNumber}>
                <Text style={styles.instructionNumberText}>{index + 1}</Text>
              </View>
              <Text style={styles.instructionText}>{instruction}</Text>
            </View>
          ))}
        </BlurView>

      </ScrollView>
    </AppScreen>
  );
}

function Header({
  title,
  onBack,
  favoriteActive,
  starredActive,
  onToggleFavorite,
  onToggleStar
}: {
  title: string;
  onBack: () => void;
  favoriteActive?: boolean;
  starredActive?: boolean;
  onToggleFavorite?: () => void;
  onToggleStar?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("common.back", { defaultValue: "Back" })} onPress={onBack} style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
        <ChevronLeft color="#494454" size={24} />
      </Pressable>
      <Text numberOfLines={1} style={styles.headerTitle}>{title}</Text>
      <View style={styles.headerRight}>
        {onToggleFavorite ? <Pressable accessibilityRole="button" accessibilityLabel={t("exerciseDetail.favorite", { defaultValue: "Favorite exercise" })} accessibilityState={{ selected: favoriteActive }} onPress={onToggleFavorite} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
          <Heart color={favoriteActive ? "#EF4444" : "#494454"} fill={favoriteActive ? "#EF4444" : "transparent"} size={20} />
        </Pressable> : null}
        {onToggleStar ? <Pressable accessibilityRole="button" accessibilityLabel={t("exerciseDetail.star", { defaultValue: "Star exercise" })} accessibilityState={{ selected: starredActive }} onPress={onToggleStar} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
          <Star color={starredActive ? "#F59E0B" : "#494454"} fill={starredActive ? "#F59E0B" : "transparent"} size={20} />
        </Pressable> : null}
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

function Stat({ label, value, bordered, educationTerm }: { label: string; value: string; bordered?: boolean; educationTerm?: EducationTerm }) {
  return (
    <View style={[styles.statItem, bordered && styles.statBorder]}>
      <View style={styles.statLabelRow}>
        <Text numberOfLines={1} style={styles.statLabel}>{label}</Text>
        {educationTerm ? <EducationInfoButton term={educationTerm} label={label} compact /> : null}
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={styles.statValue}>{value}</Text>
    </View>
  );
}

function FooterAction({ icon: Icon, label, onPress, disabled }: { icon: typeof Pause; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: Boolean(disabled) }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.footerAction, disabled && styles.footerActionDisabled, pressed && styles.pressed]}>
      <Icon color="#494454" size={16} />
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

  if (exerciseId) return undefined;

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

function buildDatasetInstructions(exercise: DatasetExercise, language: string) {
  const directSteps = exercise.instructionSteps[language] ?? exercise.instructionSteps.en;
  if (Array.isArray(directSteps) && directSteps.length) {
    return directSteps.filter(Boolean);
  }

  const text = exercise.instructions[language] ?? exercise.instructions.en;
  if (text) {
    const sentences = text
      .split(/(?<=[.!?])\s+/)
      .map((item) => item.trim())
      .filter(Boolean);
    if (sentences.length) {
      return sentences;
    }
  }

  return [
    "Set your position and brace your core before the first rep.",
    `Perform the ${exercise.name} with controlled tempo and steady breathing.`,
    "Stop if you feel sharp pain and choose a lighter movement if needed."
  ];
}

function buildTargetMuscles(exercise: DatasetExercise) {
  return [
    exercise.target,
    exercise.muscleGroup,
    exercise.bodyPart,
    ...exercise.secondaryMuscles
  ].filter((value, index, list): value is string => Boolean(value) && list.indexOf(value) === index).slice(0, 6);
}

function formatDatasetLabel(value?: string | null) {
  if (!value) {
    return "";
  }

  return value
    .replace(/[_-]/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

const styles = StyleSheet.create({
  mediaFallback: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  fullScreen: {
    paddingHorizontal: 0,
    backgroundColor: "#F5F0EB"
  },
  screen: {
    gap: 16,
    backgroundColor: "#F5F0EB"
  },
  scrollContent: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingBottom: 32
  },
  datasetScrollContent: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingBottom: 34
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
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.06)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.88)",
    shadowColor: "#1A1A2E",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 3
  },
  headerTitle: {
    flex: 1,
    color: "#1A1A2E",
    fontSize: 17,
    fontWeight: "800",
    lineHeight: 23,
    textAlign: "center"
  },
  headerRight: {
    flexDirection: "row",
    gap: 6
  },
  headerButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.06)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.88)",
    shadowColor: "#1A1A2E",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    elevation: 3
  },
  progressContainer: {
    marginBottom: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.06)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.78)",
    shadowColor: "#1A1A2E",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 3
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 8
  },
  progressLabel: {
    color: "#494454",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  progressValue: {
    color: "#6B38D4",
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16
  },
  progressBarTrack: {
    height: 7,
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: "#E7EDF5"
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: "#6B38D4"
  },
  progressBarFillStatic: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: "#6B38D4"
  },
  exerciseCard: {
    overflow: "hidden",
    marginBottom: 10,
    padding: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.74)",
    borderRadius: 26,
    backgroundColor: "rgba(255,255,255,0.66)",
    shadowColor: "#1A1A2E",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.07,
    shadowRadius: 26,
    elevation: 4
  },
  datasetHeroCard: {
    overflow: "hidden",
    marginBottom: 10,
    padding: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.74)",
    borderRadius: 26,
    backgroundColor: "rgba(255,255,255,0.66)",
    shadowColor: "#1A1A2E",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.07,
    shadowRadius: 26,
    elevation: 4
  },
  datasetHeroImageContainer: {
    aspectRatio: 1.35,
    maxHeight: 360,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.04)",
    borderRadius: 22,
    backgroundColor: "#FFFFFF"
  },
  datasetHeroImage: {
    width: "100%",
    height: "100%",
    resizeMode: "contain"
  },
  datasetTitleCard: {
    gap: 12,
    overflow: "hidden",
    marginBottom: 18,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.05)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.82)",
    shadowColor: "#1A1A2E",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 3
  },
  datasetHeroTitle: {
    fontFamily: "ManropeBold",
    color: "#1A1A2E",
    fontSize: 26,
    fontWeight: "800",
    lineHeight: 34
  },
  datasetHeroSubtitle: {
    color: "#494454",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 21
  },
  exerciseImageContainer: {
    position: "relative",
    aspectRatio: 1.35,
    maxHeight: 360,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.04)",
    borderRadius: 22,
    backgroundColor: "#FFFFFF"
  },
  exerciseImage: {
    width: "100%",
    height: "100%",
    resizeMode: "contain"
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
    borderColor: "rgba(107,56,212,0.22)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.86)"
  },
  exerciseBadgeBlue: {
    borderColor: "rgba(16,185,129,0.22)"
  },
  exerciseBadgeNeutral: {
    borderColor: "rgba(100,116,139,0.18)"
  },
  exerciseBadgeText: {
    color: "#1A1A2E",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  exerciseInfoCard: {
    gap: 5,
    overflow: "hidden",
    marginBottom: 18,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.05)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.82)",
    shadowColor: "#1A1A2E",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 3
  },
  exerciseName: {
    color: "#1A1A2E",
    fontSize: 16,
    fontWeight: "800",
    lineHeight: 21
  },
  exerciseDescription: {
    color: "#494454",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 17
  },
  statsCard: {
    overflow: "hidden",
    marginBottom: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.06)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.86)",
    shadowColor: "#1A1A2E",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.07,
    shadowRadius: 24,
    elevation: 4
  },
  statsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    justifyContent: "space-around"
  },
  statItem: {
    flexGrow: 1,
    flexBasis: "40%",
    minWidth: 100,
    alignItems: "center",
    gap: 4
  },
  statBorder: {
    borderLeftWidth: 0,
    borderLeftColor: "rgba(26,26,46,0.06)"
  },
  statLabelRow: {
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4
  },
  statLabel: {
    flexShrink: 1,
    color: "#494454",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  statValue: {
    color: "#1A1A2E",
    fontSize: 18,
    fontWeight: "800",
    lineHeight: 24,
    textTransform: "capitalize"
  },
  timerGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 16
  },
  timerCard: {
    flex: 1,
    minWidth: 150,
    alignItems: "center",
    gap: 8,
    overflow: "hidden",
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.12)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.86)",
    shadowColor: "#1A1A2E",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 22,
    elevation: 3
  },
  timerLabel: {
    color: "#494454",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  setTrackerCard: {
    flex: 1,

    minWidth: 150,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    overflow: "hidden",
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.12)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.86)",
    shadowColor: "#1A1A2E",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 22,
    elevation: 3
  },
  setTrackerLabel: {
    color: "#1A1A2E",
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 18,
    textAlign: "center"
  },
  alsoWorksCard: {
    gap: 12,
    overflow: "hidden",
    marginBottom: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.06)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.86)",
    shadowColor: "#1A1A2E",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 3
  },
  instructionsCard: {
    gap: 12,
    overflow: "hidden",
    marginBottom: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.06)",
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.86)",
    shadowColor: "#1A1A2E",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 3
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  sectionTitle: {
    flexShrink: 1,
    fontFamily: "ManropeBold",
    color: "#1A1A2E",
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
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: "rgba(107,56,212,0.12)",
    borderRadius: 999,
    backgroundColor: "rgba(107,56,212,0.08)"
  },
  tagText: {
    color: "#1A365D",
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16,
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
    backgroundColor: "#6B38D4"
  },
  instructionNumberText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16
  },
  instructionText: {
    fontFamily: "BeVietnamPro",
    flex: 1,
    color: "#494454",
    fontSize: 14,
    lineHeight: 22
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
    borderColor: "rgba(26,26,46,0.06)",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.86)",
    shadowColor: "#1A1A2E",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 3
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
    color: "#6B38D4",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: 16,
    textTransform: "uppercase"
  },
  nextExerciseDetail: {
    color: "#1A1A2E",
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 20
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: "rgba(26,26,46,0.06)",
    backgroundColor: "rgba(245,240,235,0.96)",
    shadowColor: "#1A1A2E",
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 10
  },
  completeButton: {
    minHeight: 64,
    overflow: "hidden",
    marginBottom: 12,
    borderRadius: 16,
    shadowColor: "#6B38D4",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 8
  },
  completeGradient: {
    minHeight: 64,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  completeText: {
    flexShrink: 1,
    textAlign: "center",
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "800",
    lineHeight: 26
  },
  datasetStartButton: {
    minHeight: 56,
    overflow: "hidden",
    marginTop: 2,
    marginBottom: 18,
    borderRadius: 16,
    shadowColor: "#6B38D4",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.34,
    shadowRadius: 20,
    elevation: 8
  },
  datasetStartGradient: {
    minHeight: 56,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9
  },
  datasetStartText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 22
  },
  disabledButton: {
    opacity: 0.58
  },
  footerActions: {
    flexDirection: "row",
    gap: 8
  },
  footerActionsInline: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 16
  },
  footerAction: {
    flex: 1,
    minWidth: 82,
    paddingHorizontal: 8,
    paddingVertical: 12,
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: "rgba(26,26,46,0.06)",
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.86)"
  },
  footerActionDisabled: {
    opacity: 0.45
  },
  footerActionText: {
    flexShrink: 1,
    textAlign: "center",
    color: "#494454",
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
    borderColor: "rgba(26,26,46,0.06)",
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.86)",
    shadowColor: "#1A1A2E",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 3
  },
  statusTitle: {
    color: "#1A1A2E",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 26
  },
  bodyText: {
    color: "#494454",
    fontSize: 14,
    lineHeight: 20
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.985 }]
  }
});
