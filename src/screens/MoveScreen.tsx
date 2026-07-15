import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Bell, Camera, Check, Clock3, Dumbbell, Play, Search, Settings, Star } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { useTranslation } from "react-i18next";

import { AppScreen } from "../components";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import { exerciseService, groupExercisesByCategory, type DatasetDifficulty, type DatasetExercise, type DatasetWorkoutType } from "../services/ExerciseService";
import { HapticService } from "../services/HapticService";
import { SoundService } from "../services/SoundService";
import {
  getRecommendedWorkout,
  getTodayWorkouts,
  getWorkoutDetails,
  getWorkoutHistory,
  getWorkoutsByGoal,
  workoutRoutines,
  type WorkoutDetails,
  type WorkoutGoal,
  type WorkoutLog
} from "../services/WorkoutService";
import {
  localizeDifficulty,
  localizeEquipment,
  localizeExerciseName,
  localizeMuscle,
  localizeWorkoutGoal,
  localizeWorkoutName
} from "../utils/workoutLocalization";

console.log("[FitAI] MoveScreen module loaded");

type MoveFilter = WorkoutGoal | "all" | "yoga";

const filters: Array<{ id: MoveFilter; labelKey: string }> = [
  { id: "all", labelKey: "move.all" },
  { id: "lose_fat", labelKey: "move.loseFat" },
  { id: "build_muscle", labelKey: "move.buildMuscle" },
  { id: "improve_endurance", labelKey: "move.endurance" },
  { id: "yoga", labelKey: "move.yoga" }
];

const datasetWorkoutTypes: Array<{ id: DatasetWorkoutType; labelKey: string }> = [
  { id: "home", labelKey: "move.home" },
  { id: "gym", labelKey: "move.gym" },
  { id: "studio", labelKey: "move.studio" }
];

const datasetDifficulties: DatasetDifficulty[] = ["beginner", "intermediate", "advanced"];

const workoutImages = [
  "https://lh3.googleusercontent.com/aida-public/AB6AXuATOYlxrTYQ_8zwUefVuRs3lLxE8jaObEOcOvtDtxGJ4FZYagKOi71SaI01a63bI-drUZfQxeYyWA-ofWIhmnP0Zw3exQn-2tv3pcReJneNui9RyZju9kAB1nywH2lf8ET3FFS0FsUsRmyxNIYdXIsJL4oiGBPP6IYvIZNFlzrEaTU_rqNwyUhQ_YQwAA9033Pm5aW2jgx-wJfG6EnbpB5Sdx9kURDkT2uNnIrP4naKjEjydWK_Et0_QUHyeijeFaDYwbibQX-l_4s",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuAujc2IAdRcZ4gVlEfj1la9OFdTXfSNeZ5-dbq8vQn7rYKkgk_k7tC6hdviWBSiTmLD2achtsFM91qZEqA0DMljsGLXG7C_mbks8zojoQvNHWbvqS__4uz6tH8TXnIZ4Zuh63D-1TfHtEovqEuRrreygryjkftnF68PSGA9Efs7lBGsAd0eFA-ECgt_ZENDa6p7kAM1BfXCrwHFy2xkvx889OSf5W0XN6xviKbAtFnlqBN7cBR2KSO8mSFNaNJupL3tSVvOnjTBPo8",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuBZqdwOhH4XcdcOUJHg-rlZFicLf7wJnwd1f7Fgv3i2FfsHJkiEslmen4W_4kEQ8j-eA85dFrTny4AHxSAkK1qZ34LXoU46RQZwHNMGaFsncIBZq2ex7yhsrfMc9fq-4Jmbh3QHPIAdGVYEXQBvnZ24vQ0A30TveIYs5cy_2ZQLwa4XCij-fMBNPexWM_eEZwdNfVE3qwNABwa4Z-q7ZtkAyzmYAW8rYGa5dMiSs51X39IWwkGAcQ2IkYPbwrB7iN0YKacn_ohnFoU",
  "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=80"
];

const avatarUrl = "https://lh3.googleusercontent.com/aida-public/AB6AXuDR0U1J8EK9Il5Rqg7I7aJ3gczSxHeQGuolNxcF-nFCJrsdsKfLMkrJ3-OGlBt-jSHOyzJ6zXou2G6n9gUpligeiVF2TXUVcr_oRD8JGQm0w_d7j9V2pU7muDCPU4sLU5Utad9VBZa-vhFgpc_M15zihdVBhhbFqpTCdgTD6LR9hyzj7uL-Ik6jY_oZd2lUD5SuvIoRRmeImJdGvbJJih4ZHOHlcwQ9ze91Jg-lgj0_BnMbfcT9nYT0p5Rt6ER2qHlUGU6tth_IqVQ";

export function MoveScreen() {
  const { t, i18n } = useTranslation();
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, isConfigured } = useAuth();
  const { profile } = useProfile();
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<MoveFilter>("all");
  const [favorites, setFavorites] = useState<Set<string>>(() => new Set());
  const [history, setHistory] = useState<WorkoutLog[]>([]);
  const [todayLogs, setTodayLogs] = useState<WorkoutLog[]>([]);
  const [exerciseLoading, setExerciseLoading] = useState(true);
  const [datasetExercises, setDatasetExercises] = useState<DatasetExercise[]>([]);
  const [selectedWorkoutType, setSelectedWorkoutType] = useState<DatasetWorkoutType>("home");
  const [selectedDifficulty, setSelectedDifficulty] = useState<DatasetDifficulty>("beginner");
  const [error, setError] = useState<string | undefined>();
  const [exerciseError, setExerciseError] = useState<string | undefined>();

  const recommendedRoutine = useMemo(() => getRecommendedWorkout(profile.fitnessGoal ?? profile.goal), [profile.fitnessGoal, profile.goal]);
  const featuredWorkout = useMemo(() => getWorkoutDetails(recommendedRoutine.id) ?? getWorkoutDetails(workoutRoutines[0].id), [recommendedRoutine.id]);
  const completedToday = useMemo(() => new Set(todayLogs.map((log) => log.routineName.toLowerCase())), [todayLogs]);
  const exerciseGroups = useMemo(() => groupExercisesByCategory(datasetExercises), [datasetExercises]);

  const workouts = useMemo(() => {
    const baseRoutines = activeFilter === "yoga"
      ? workoutRoutines.filter((routine) => routine.duration <= 30)
      : getWorkoutsByGoal(activeFilter);
    const query = searchQuery.trim().toLowerCase();

    return baseRoutines
      .map((routine) => getWorkoutDetails(routine.id))
      .filter((workout): workout is WorkoutDetails => Boolean(workout))
      .filter((workout) => {
        if (!query) {
          return true;
        }

        const searchable = [
          workout.name,
          localizeWorkoutName(i18n.language, workout.id, workout.name),
          workout.goal,
          localizeWorkoutGoal(i18n.language, workout.goal),
          workout.difficulty,
          localizeDifficulty(i18n.language, workout.difficulty),
          ...workout.exercises.flatMap((entry) => [entry.exercise.name, localizeExerciseName(i18n.language, entry.exercise.id, entry.exercise.name)]),
          ...workout.exercises.flatMap((entry) => entry.exercise.muscle_group),
          ...workout.exercises.flatMap((entry) => entry.exercise.muscle_group.map((muscle) => localizeMuscle(i18n.language, muscle))),
          ...workout.exercises.flatMap((entry) => [entry.exercise.equipment, localizeEquipment(i18n.language, entry.exercise.equipment)])
        ].join(" ").toLowerCase();

        return searchable.includes(query);
      });
  }, [activeFilter, i18n.language, searchQuery]);

  const refreshDatasetExercises = useCallback(async () => {
    try {
      setExerciseLoading(true);
      setExerciseError(undefined);
      const nextExercises = await exerciseService.getExercisesWithFilters({
        workoutType: selectedWorkoutType,
        difficulty: selectedDifficulty,
        search: searchQuery,
        limit: 72
      });
      setDatasetExercises(nextExercises);
    } catch (datasetError) {
      setExerciseError(datasetError instanceof Error ? datasetError.message : t("move.exerciseLoadFailed", { defaultValue: "Could not load exercise dataset." }));
      setDatasetExercises([]);
    } finally {
      setExerciseLoading(false);
    }
  }, [searchQuery, selectedDifficulty, selectedWorkoutType, t]);

  const refreshHistory = useCallback(async () => {
    if (!user || !isConfigured) {
      setHistory([]);
      setTodayLogs([]);
      return;
    }

    try {
      setError(undefined);
      const [nextHistory, nextToday] = await Promise.all([
        getWorkoutHistory(user.id, 20),
        getTodayWorkouts(user.id)
      ]);
      setHistory(nextHistory);
      setTodayLogs(nextToday);
    } catch (historyError) {
      setError(historyError instanceof Error ? historyError.message : t("move.historyLoadFailed", { defaultValue: "Could not load workout history." }));
    }
  }, [isConfigured, user]);

  useFocusEffect(
    useCallback(() => {
      void refreshHistory();
    }, [refreshHistory])
  );

  useEffect(() => {
    void refreshDatasetExercises();
  }, [refreshDatasetExercises]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refreshHistory(), refreshDatasetExercises()]);
    setRefreshing(false);
  }, [refreshDatasetExercises, refreshHistory]);

  function openRoutine(workout: WorkoutDetails) {
    HapticService.impactLight();
    rootNavigation.navigate("WorkoutDetail", { routineId: workout.id });
  }

  function startRoutine(workout: WorkoutDetails) {
    HapticService.impactMedium();
    SoundService.play("success");
    rootNavigation.navigate("ActiveWorkout", { routineId: workout.id });
  }

  function toggleFavorite(workoutId: string) {
    HapticService.selection();
    SoundService.play("tap");
    setFavorites((current) => {
      const next = new Set(current);
      if (next.has(workoutId)) {
        next.delete(workoutId);
      } else {
        next.add(workoutId);
      }
      return next;
    });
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
            <Text style={styles.headerTitle}>{t("move.title")}</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("notifications.title", { defaultValue: "Notifications" })}
              onPress={() => rootNavigation.navigate("Notifications")}
              style={({ pressed }) => [styles.filterButton, pressed && styles.pressed]}
            >
              <Bell color="#cebdff" size={18} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("settings.title", { defaultValue: "Settings" })}
              onPress={() => rootNavigation.navigate("Settings")}
              style={({ pressed }) => [styles.filterButton, pressed && styles.pressed]}
            >
              <Settings color="#cebdff" size={18} />
            </Pressable>
          </View>
        </View>

        <View style={styles.searchContainer}>
          <BlurView intensity={22} tint="dark" style={styles.searchBar}>
            <Search color="rgba(255,255,255,0.48)" size={18} />
            <TextInput
              style={styles.searchInput}
              placeholder={t("move.searchWorkouts")}
              placeholderTextColor="rgba(255,255,255,0.42)"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            <Pressable accessibilityRole="button" onPress={() => HapticService.selection()} style={({ pressed }) => [styles.cameraButton, pressed && styles.pressed]}>
              <Camera color="#cebdff" size={18} />
            </Pressable>
          </BlurView>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterContainer} contentContainerStyle={styles.filterContent}>
          {filters.map((filter) => (
            <FilterPill
              key={filter.id}
              label={filter.id === "yoga" ? t(filter.labelKey) : localizeWorkoutGoal(i18n.language, filter.id)}
              selected={activeFilter === filter.id}
              onPress={() => {
                HapticService.selection();
                setActiveFilter(filter.id);
              }}
            />
          ))}
        </ScrollView>

        <BlurView intensity={18} tint="dark" style={styles.datasetPanel}>
          <View style={styles.datasetHeader}>
            <View>
              <Text style={styles.datasetOverline}>{t("move.exerciseDataset", { defaultValue: "Exercise Dataset" })}</Text>
              <Text style={styles.datasetTitle}>{t("move.exerciseDatasetCount", { count: 1324, defaultValue: "1,324 GIF exercises" })}</Text>
            </View>
            {exerciseLoading ? <ActivityIndicator color="#cebdff" /> : null}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.datasetFilterRow}>
            {datasetWorkoutTypes.map((type) => (
              <DatasetFilterPill
                key={type.id}
                label={t(type.labelKey, { defaultValue: capitalize(type.id) })}
                selected={selectedWorkoutType === type.id}
                onPress={() => {
                  HapticService.selection();
                  setSelectedWorkoutType(type.id);
                }}
              />
            ))}
          </ScrollView>

          <View style={styles.difficultyRow}>
            {datasetDifficulties.map((difficulty) => (
              <DatasetFilterPill
                key={difficulty}
                label={localizeDifficulty(i18n.language, difficulty)}
                selected={selectedDifficulty === difficulty}
                compact
                onPress={() => {
                  HapticService.selection();
                  setSelectedDifficulty(difficulty);
                }}
              />
            ))}
          </View>

          {exerciseError ? <Text style={styles.datasetNotice}>{exerciseError}</Text> : null}

          {!exerciseLoading && !datasetExercises.length ? (
            <Text style={styles.datasetNotice}>{t("move.noExercisesFound", { defaultValue: "No exercises match these filters." })}</Text>
          ) : null}

          {Object.entries(exerciseGroups).slice(0, 4).map(([category, exercisesInCategory]) => (
            <View key={category} style={styles.datasetGroup}>
              <View style={styles.datasetGroupHeader}>
                <Text style={styles.datasetGroupTitle}>{formatDatasetCategory(i18n.language, category)}</Text>
                <Text style={styles.datasetGroupCount}>{t("move.exerciseCount", { count: exercisesInCategory.length, defaultValue: `${exercisesInCategory.length} exercises` })}</Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.datasetCardRow}>
                {exercisesInCategory.slice(0, 10).map((exercise) => (
                  <DatasetExerciseCard key={exercise.id} exercise={exercise} language={i18n.language} />
                ))}
              </ScrollView>
            </View>
          ))}
        </BlurView>

        {featuredWorkout ? (
          <FeaturedWorkoutCard
            workout={featuredWorkout}
            imageUrl={getWorkoutImage(featuredWorkout.id, 0)}
            onView={() => openRoutine(featuredWorkout)}
            onStart={() => startRoutine(featuredWorkout)}
            labels={{
              workoutOfDay: t("move.workoutOfDay", { defaultValue: t("move.workoutOfTheDay") }),
              startNow: t("move.startNow"),
              moves: t("move.exercises")
            }}
          />
        ) : null}

        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>{t("move.recommended")}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              HapticService.selection();
              rootNavigation.navigate("ExerciseLibrary");
            }}
            style={({ pressed }) => [styles.listActionButton, pressed && styles.pressed]}
          >
            <Text style={styles.listAction}>{t("common.viewAll")}</Text>
          </Pressable>
        </View>

        {error ? (
          <BlurView intensity={18} tint="dark" style={styles.noticeCard}>
            <Text style={styles.noticeText}>{error}</Text>
          </BlurView>
        ) : null}

        <View style={styles.workoutList}>
          {workouts.map((workout, index) => (
            <WorkoutRow
              key={workout.id}
              workout={workout}
              imageUrl={getWorkoutImage(workout.id, index + 1)}
              favorite={favorites.has(workout.id)}
              completedToday={completedToday.has(workout.name.toLowerCase())}
              onToggleFavorite={() => toggleFavorite(workout.id)}
              onView={() => openRoutine(workout)}
              onStart={() => startRoutine(workout)}
            />
          ))}
          {!workouts.length ? (
            <BlurView intensity={18} tint="dark" style={styles.noticeCard}>
              <Text style={styles.noticeText}>{t("move.noWorkouts")}</Text>
            </BlurView>
          ) : null}
        </View>

        <View style={styles.historySummary}>
          <SummaryChip label={t("progress.thisWeek", { period: t("progress.week").toLowerCase() })} value={`${history.length}`} />
          <SummaryChip label={t("profile.favorites", { defaultValue: "Favorites" })} value={`${favorites.size}`} />
          <SummaryChip label={t("tabs.today")} value={`${todayLogs.length}`} />
        </View>
      </ScrollView>

    </AppScreen>
  );
}

function FilterPill({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.filterPill, selected && styles.filterPillActive, pressed && styles.pressed]}
    >
      <Text style={[styles.filterPillText, selected && styles.filterPillTextActive]}>{label}</Text>
    </Pressable>
  );
}

function DatasetFilterPill({
  label,
  selected,
  compact,
  onPress
}: {
  label: string;
  selected: boolean;
  compact?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.datasetFilterPill, compact && styles.datasetFilterPillCompact, selected && styles.datasetFilterPillActive, pressed && styles.pressed]}
    >
      <Text style={[styles.datasetFilterPillText, selected && styles.datasetFilterPillTextActive]}>{label}</Text>
    </Pressable>
  );
}

function DatasetExerciseCard({ exercise, language }: { exercise: DatasetExercise; language: string }) {
  const [mediaFailed, setMediaFailed] = useState(false);
  const title = localizeExerciseName(language, exercise.id, exercise.name);
  const equipment = exercise.equipment ? localizeEquipment(language, exercise.equipment) : "Body weight";
  const target = exercise.target ? localizeMuscle(language, exercise.target) : exercise.muscleGroup ? localizeMuscle(language, exercise.muscleGroup) : "";
  const mediaUrl = exercise.gifUrl || exercise.imageUrl;

  return (
    <View style={styles.datasetExerciseCard}>
      <View style={styles.datasetExerciseMedia}>
        {mediaUrl && !mediaFailed ? (
          <Image source={{ uri: mediaUrl }} onError={() => setMediaFailed(true)} style={styles.datasetExerciseImage} />
        ) : (
          <LinearGradient colors={["rgba(108,60,225,0.62)", "rgba(71,214,255,0.24)"]} style={StyleSheet.absoluteFill} />
        )}
        <LinearGradient colors={["rgba(10,10,26,0.02)", "rgba(10,10,26,0.76)"]} style={StyleSheet.absoluteFill} />
        <View style={styles.datasetDifficultyBadge}>
          <Text style={styles.datasetDifficultyText}>{localizeDifficulty(language, exercise.difficulty).toUpperCase()}</Text>
        </View>
      </View>
      <View style={styles.datasetExerciseInfo}>
        <Text numberOfLines={2} style={styles.datasetExerciseName}>{title}</Text>
        <Text numberOfLines={1} style={styles.datasetExerciseMeta}>{equipment}</Text>
        {target ? <Text numberOfLines={1} style={styles.datasetExerciseTarget}>{target}</Text> : null}
      </View>
    </View>
  );
}

function FeaturedWorkoutCard({
  workout,
  imageUrl,
  onView,
  onStart,
  labels
}: {
  workout: WorkoutDetails;
  imageUrl: string;
  onView: () => void;
  onStart: () => void;
  labels: {
    workoutOfDay: string;
    startNow: string;
    moves: string;
  };
}) {
  const { i18n, t } = useTranslation();
  const workoutName = localizeWorkoutName(i18n.language, workout.id, workout.name);

  return (
    <View style={styles.featuredContainer}>
      <View style={styles.featuredGlow} />
      <BlurView intensity={20} tint="dark" style={styles.featuredCard}>
        <Pressable accessibilityRole="button" onPress={onView} style={({ pressed }) => [styles.featuredPress, pressed && styles.pressed]}>
          <View style={styles.featuredImageContainer}>
            <Image source={{ uri: imageUrl }} style={styles.featuredImage} />
            <LinearGradient colors={["rgba(10,10,26,0.02)", "rgba(10,10,26,0.92)"]} style={StyleSheet.absoluteFill} />
            <View style={styles.featuredBadge}>
              <Text style={styles.featuredBadgeText}>{labels.workoutOfDay}</Text>
            </View>
          </View>
          <View style={styles.featuredContent}>
            <Text style={styles.featuredTitle}>{workoutName}</Text>
            <View style={styles.featuredMeta}>
              <MetaPill icon={<Clock3 color="#cbc3d7" size={14} />} label={`${workout.duration} ${t("move.min")}`} />
              <MetaPill icon={<Dumbbell color="#cbc3d7" size={14} />} label={localizeDifficulty(i18n.language, workout.difficulty)} />
              <MetaPill icon={<Play color="#cbc3d7" size={14} />} label={`${workout.exercises.length} ${labels.moves}`} />
            </View>
            <Pressable accessibilityRole="button" onPress={onStart} style={({ pressed }) => [styles.featuredButton, pressed && styles.pressed]}>
              <LinearGradient colors={["#6c3ce1", "#4a00e0"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.featuredButtonGradient}>
                <Text style={styles.featuredButtonText}>{labels.startNow}</Text>
              </LinearGradient>
            </Pressable>
          </View>
        </Pressable>
      </BlurView>
    </View>
  );
}

function WorkoutRow({
  workout,
  imageUrl,
  favorite,
  completedToday,
  onToggleFavorite,
  onView,
  onStart
}: {
  workout: WorkoutDetails;
  imageUrl: string;
  favorite: boolean;
  completedToday: boolean;
  onToggleFavorite: () => void;
  onView: () => void;
  onStart: () => void;
}) {
  const { i18n, t } = useTranslation();
  const muscles = Array.from(new Set(workout.exercises.flatMap((entry) => entry.exercise.muscle_group))).slice(0, 2);
  const equipment = Array.from(new Set(workout.exercises.map((entry) => entry.exercise.equipment))).slice(0, 1);
  const workoutName = localizeWorkoutName(i18n.language, workout.id, workout.name);

  return (
    <BlurView intensity={20} tint="dark" style={styles.workoutCard}>
      <Pressable accessibilityRole="button" onPress={onView} style={({ pressed }) => [styles.workoutCardContent, pressed && styles.pressed]}>
        <View style={styles.workoutImageContainer}>
          <Image source={{ uri: imageUrl }} style={styles.workoutImage} />
          <View style={styles.workoutOverlay} />
          {completedToday ? (
            <View style={styles.completedOverlay}>
              <Check color="#ffffff" size={18} />
            </View>
          ) : null}
        </View>

        <View style={styles.workoutInfo}>
          <View style={styles.rowTop}>
            <Text style={[styles.workoutBadgeText, { color: getLevelColor(workout.difficulty) }]}>{localizeDifficulty(i18n.language, workout.difficulty).toUpperCase()}</Text>
            <Pressable accessibilityRole="button" onPress={onToggleFavorite} style={styles.favoriteButton}>
              <Star color={favorite ? "#cebdff" : "rgba(255,255,255,0.55)"} fill={favorite ? "#cebdff" : "transparent"} size={17} />
            </Pressable>
          </View>
          <Text numberOfLines={1} style={styles.workoutTitle}>{workoutName}</Text>
          <Text style={styles.workoutMeta}>{workout.duration} {t("move.min")} · {localizeWorkoutGoal(i18n.language, workout.goal)}</Text>
          <View style={styles.badgeRow}>
            {[...muscles, ...equipment].map((badge) => (
              <View key={badge} style={styles.smallBadge}>
                <Text numberOfLines={1} style={styles.smallBadgeText}>
                  {equipment.includes(badge) ? localizeEquipment(i18n.language, badge) : localizeMuscle(i18n.language, badge)}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <Pressable accessibilityRole="button" onPress={onStart} style={({ pressed }) => [styles.playButton, pressed && styles.pressed]}>
          <LinearGradient colors={["#6c3ce1", "#4a00e0"]} style={styles.playGradient}>
            <Play color="#ffffff" fill="#ffffff" size={14} />
          </LinearGradient>
        </Pressable>
      </Pressable>
    </BlurView>
  );
}

function MetaPill({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <View style={styles.featuredMetaItem}>
      {icon}
      <Text style={styles.featuredMetaText}>{label}</Text>
    </View>
  );
}

function SummaryChip({ label, value }: { label: string; value: string }) {
  return (
    <BlurView intensity={16} tint="dark" style={styles.summaryChip}>
      <Text style={styles.summaryValue}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </BlurView>
  );
}

function getWorkoutImage(id: string, index: number) {
  const hash = id.split("").reduce((total, char) => total + char.charCodeAt(0), index);
  return workoutImages[Math.abs(hash) % workoutImages.length];
}

function getLevelColor(level: string) {
  switch (level.toLowerCase()) {
    case "beginner":
      return "#ffb3b0";
    case "intermediate":
      return "#47d6ff";
    case "advanced":
      return "#cebdff";
    default:
      return "#cbc3d7";
  }
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatDatasetCategory(language: string, category: string) {
  return localizeMuscle(language, category).replace(/\b\w/g, (letter) => letter.toUpperCase());
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 0
  },
  scrollContent: {
    paddingBottom: 132
  },
  header: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8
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
    width: 40,
    height: 40,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    borderRadius: 999
  },
  avatar: {
    width: "100%",
    height: "100%"
  },
  headerTitle: {
    color: "#cebdff",
    fontSize: 24,
    fontWeight: "800",
    lineHeight: 30
  },
  filterButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  searchContainer: {
    paddingHorizontal: 20,
    marginVertical: 12
  },
  searchBar: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.05)",
    paddingHorizontal: 16
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    color: "#e7e0ee",
    fontSize: 16,
    lineHeight: 22,
    padding: 0
  },
  cameraButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999
  },
  filterContent: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 4,
    marginBottom: 16
  },
  filterContainer: {
    maxHeight: 50
  },
  filterPill: {
    flexShrink: 0,
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  filterPillActive: {
    borderColor: "#6c3ce1",
    backgroundColor: "#6c3ce1"
  },
  filterPillText: {
    color: "#cbc3d7",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: 16,
    textTransform: "uppercase"
  },
  filterPillTextActive: {
    color: "#ffffff"
  },
  datasetPanel: {
    overflow: "hidden",
    marginHorizontal: 20,
    marginBottom: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.055)"
  },
  datasetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 14
  },
  datasetOverline: {
    color: "#cebdff",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.7,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  datasetTitle: {
    color: "#e7e0ee",
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 24
  },
  datasetFilterRow: {
    flexDirection: "row",
    gap: 8,
    paddingBottom: 10
  },
  difficultyRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12
  },
  datasetFilterPill: {
    minHeight: 34,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 15,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.055)"
  },
  datasetFilterPillCompact: {
    flex: 1,
    paddingHorizontal: 8
  },
  datasetFilterPillActive: {
    borderColor: "#6c3ce1",
    backgroundColor: "rgba(108,60,225,0.84)"
  },
  datasetFilterPillText: {
    color: "#cbc3d7",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.35,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  datasetFilterPillTextActive: {
    color: "#ffffff"
  },
  datasetNotice: {
    color: "rgba(203,195,215,0.72)",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18,
    paddingVertical: 10
  },
  datasetGroup: {
    gap: 10,
    marginTop: 12
  },
  datasetGroupHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  datasetGroupTitle: {
    color: "#e7e0ee",
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 22,
    textTransform: "capitalize"
  },
  datasetGroupCount: {
    color: "rgba(203,195,215,0.58)",
    fontSize: 11,
    fontWeight: "800",
    lineHeight: 14
  },
  datasetCardRow: {
    gap: 12,
    paddingRight: 4
  },
  datasetExerciseCard: {
    width: 152,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 16,
    backgroundColor: "rgba(10,10,26,0.42)"
  },
  datasetExerciseMedia: {
    height: 128,
    overflow: "hidden",
    position: "relative",
    backgroundColor: "rgba(255,255,255,0.04)"
  },
  datasetExerciseImage: {
    width: "100%",
    height: "100%"
  },
  datasetDifficultyBadge: {
    position: "absolute",
    right: 8,
    bottom: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(10,10,26,0.72)"
  },
  datasetDifficultyText: {
    color: "#cebdff",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.4,
    lineHeight: 11
  },
  datasetExerciseInfo: {
    gap: 4,
    padding: 12
  },
  datasetExerciseName: {
    minHeight: 40,
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 20
  },
  datasetExerciseMeta: {
    color: "rgba(203,195,215,0.74)",
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16
  },
  datasetExerciseTarget: {
    color: "rgba(71,214,255,0.82)",
    fontSize: 11,
    fontWeight: "800",
    lineHeight: 14
  },
  featuredContainer: {
    position: "relative",
    paddingHorizontal: 20,
    marginBottom: 24
  },
  featuredGlow: {
    position: "absolute",
    top: -4,
    right: 16,
    bottom: 4,
    left: 16,
    borderRadius: 24,
    shadowColor: "#cebdff",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 30,
    elevation: 10
  },
  featuredCard: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  featuredPress: {
    overflow: "hidden"
  },
  featuredImageContainer: {
    height: 200,
    position: "relative"
  },
  featuredImage: {
    width: "100%",
    height: "100%",
    opacity: 0.7
  },
  featuredBadge: {
    position: "absolute",
    top: 16,
    left: 16,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: "rgba(108,60,225,0.3)",
    borderRadius: 999,
    backgroundColor: "rgba(108,60,225,0.2)"
  },
  featuredBadgeText: {
    color: "#cebdff",
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  featuredContent: {
    position: "relative",
    gap: 12,
    padding: 20,
    marginTop: -42
  },
  featuredTitle: {
    color: "#ffffff",
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 34
  },
  featuredMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 4
  },
  featuredMetaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  featuredMetaText: {
    color: "#cbc3d7",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 18,
    textTransform: "capitalize"
  },
  featuredButton: {
    overflow: "hidden",
    borderRadius: 12,
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 8
  },
  featuredButtonGradient: {
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 15
  },
  featuredButtonText: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "800",
    lineHeight: 24
  },
  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginBottom: 16
  },
  listTitle: {
    color: "#e7e0ee",
    fontSize: 24,
    fontWeight: "800",
    lineHeight: 30
  },
  listAction: {
    color: "#cebdff",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: 16,
    textTransform: "uppercase"
  },
  listActionButton: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: 8,
    borderRadius: 999
  },
  workoutList: {
    gap: 12,
    paddingHorizontal: 20
  },
  workoutCard: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.05)",
    padding: 12
  },
  workoutCardContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14
  },
  workoutImageContainer: {
    width: 96,
    height: 96,
    position: "relative",
    overflow: "hidden",
    borderRadius: 8
  },
  workoutImage: {
    width: "100%",
    height: "100%"
  },
  workoutOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.2)"
  },
  completedOverlay: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 26,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: "rgba(108,60,225,0.92)"
  },
  workoutInfo: {
    flex: 1,
    minWidth: 0
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 4
  },
  workoutBadgeText: {
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  favoriteButton: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999
  },
  workoutTitle: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "800",
    lineHeight: 21,
    marginBottom: 2
  },
  workoutMeta: {
    color: "#cbc3d7",
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 18,
    textTransform: "capitalize"
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 8
  },
  smallBadge: {
    maxWidth: 92,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  smallBadgeText: {
    color: "rgba(255,255,255,0.62)",
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 12,
    textTransform: "capitalize"
  },
  playButton: {
    width: 40,
    height: 40,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(108,60,225,0.3)",
    borderRadius: 999
  },
  playGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  noticeCard: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.05)",
    padding: 16,
    marginHorizontal: 20,
    marginBottom: 12
  },
  noticeText: {
    color: "#cbc3d7",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
    textAlign: "center"
  },
  historySummary: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 18
  },
  summaryChip: {
    flex: 1,
    overflow: "hidden",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.05)",
    padding: 12
  },
  summaryValue: {
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 25
  },
  summaryLabel: {
    color: "#cebdff",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.4,
    lineHeight: 13,
    textTransform: "uppercase"
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.98 }]
  }
});
