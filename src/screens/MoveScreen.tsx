import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Bell, Building2, ChevronRight, Clock3, Dumbbell, Flame, Heart, House, Play, Search, Settings, Sparkles, Video } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ListRenderItemInfo
} from "react-native";
import { useTranslation } from "react-i18next";

import { AppScreen } from "../components";
import { useAuth } from "../data/auth";
import type { RootStackParamList } from "../navigation";
import { exerciseService, type DatasetDifficulty, type DatasetExercise, type DatasetWorkoutType } from "../services/ExerciseService";
import { HapticService } from "../services/HapticService";
import { SoundService } from "../services/SoundService";

const fallbackImageUrl = "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=80";

const moveColors = {
  background: "#F5F0EB",
  card: "rgba(255,255,255,0.72)",
  input: "rgba(255,255,255,0.4)",
  border: "rgba(255,255,255,0.3)",
  strongBorder: "rgba(0,0,0,0.06)",
  textPrimary: "#1A1A2E",
  textSecondary: "#494454",
  textMuted: "rgba(26,26,46,0.42)",
  primary: "#6B38D4",
  primarySoft: "rgba(107,56,212,0.12)",
  teal: "#006A61",
  coral: "#FCA5A5",
  white: "#FFFFFF"
};

type WorkoutTypeFilter = DatasetWorkoutType | "all";

const workoutTypes: Array<{ id: WorkoutTypeFilter; labelKey: string; fallback: string; icon: typeof House }> = [
  { id: "all", labelKey: "move.all", fallback: "All", icon: Sparkles },
  { id: "home", labelKey: "move.home", fallback: "Home", icon: House },
  { id: "gym", labelKey: "move.gym", fallback: "Gym", icon: Dumbbell },
  { id: "studio", labelKey: "move.studio", fallback: "Studio", icon: Building2 }
];

export function MoveScreen() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedWorkoutType, setSelectedWorkoutType] = useState<WorkoutTypeFilter>("all");
  const [workoutOfTheDay, setWorkoutOfTheDay] = useState<DatasetExercise | undefined>();
  const [exercises, setExercises] = useState<DatasetExercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => new Set());

  const filteredSubtitle = useMemo(() => {
    const type = workoutTypes.find((item) => item.id === selectedWorkoutType);
    return t(type?.labelKey ?? "move.all", { defaultValue: type?.fallback ?? "All" });
  }, [selectedWorkoutType, t]);

  const loadExercises = useCallback(async (isRefresh = false) => {
    setError(undefined);
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const [dailyExercise, exerciseResults, favorites] = await Promise.all([
        exerciseService.getWorkoutOfTheDay(),
        exerciseService.getExercisesWithFilters({
          workoutType: selectedWorkoutType,
          search: searchQuery,
          limit: 1324
        }),
        user?.id ? exerciseService.getFavorites(user.id) : Promise.resolve([])
      ]);

      setWorkoutOfTheDay(dailyExercise ?? exerciseResults[0]);
      setExercises(exerciseResults);
      if (user?.id) {
        setFavoriteIds(new Set(favorites));
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t("common.error", { defaultValue: "Something went wrong." }));
      setExercises([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [searchQuery, selectedWorkoutType, t, user?.id]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      void loadExercises(false);
    }, searchQuery ? 220 : 0);

    return () => clearTimeout(timeout);
  }, [loadExercises, searchQuery]);

  useFocusEffect(
    useCallback(() => {
      void loadExercises(false);
    }, [loadExercises])
  );

  const openExercise = useCallback((exercise: DatasetExercise) => {
    HapticService.selection();
    SoundService.play("tap");
    navigation.navigate("ExerciseDetail", { exerciseId: exercise.id });
  }, [navigation]);

  const onRefresh = useCallback(() => {
    void loadExercises(true);
  }, [loadExercises]);

  const toggleFavorite = useCallback(async (exerciseId: string) => {
    HapticService.selection();

    if (!user) {
      setFavoriteIds((current) => {
        const next = new Set(current);
        if (next.has(exerciseId)) {
          next.delete(exerciseId);
        } else {
          next.add(exerciseId);
        }
        return next;
      });
      return;
    }

    const wasFavorite = favoriteIds.has(exerciseId);
    setFavoriteIds((current) => {
      const next = new Set(current);
      if (wasFavorite) {
        next.delete(exerciseId);
      } else {
        next.add(exerciseId);
      }
      return next;
    });

    try {
      const nextState = await exerciseService.toggleFavorite(user.id, exerciseId);
      setFavoriteIds((current) => {
        const next = new Set(current);
        if (nextState.favorited) {
          next.add(exerciseId);
        } else {
          next.delete(exerciseId);
        }
        return next;
      });
    } catch (favoriteError) {
      setFavoriteIds((current) => {
        const next = new Set(current);
        if (wasFavorite) {
          next.add(exerciseId);
        } else {
          next.delete(exerciseId);
        }
        return next;
      });
      setError(favoriteError instanceof Error ? favoriteError.message : t("move.favoriteError", { defaultValue: "Could not update favorite." }));
    }
  }, [favoriteIds, t, user]);

  function renderExercise({ item }: ListRenderItemInfo<DatasetExercise>) {
    return (
      <ExerciseGridCard
        exercise={item}
        isFavorite={favoriteIds.has(item.id)}
        favoriteLabel={favoriteIds.has(item.id) ? t("move.removeFavorite", { defaultValue: "Remove favorite" }) : t("move.addFavorite", { defaultValue: "Add favorite" })}
        onFavorite={() => void toggleFavorite(item.id)}
        onPress={() => openExercise(item)}
      />
    );
  }

  return (
    <AppScreen scroll={false} contentStyle={styles.screen}>
      <FlatList
        data={exercises}
        renderItem={renderExercise}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={styles.gridRow}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={moveColors.primary} />}
        ListHeaderComponent={(
          <View style={styles.headerContent}>
            <View style={styles.topBar}>
              <View>
                <Text style={styles.screenTitle}>{t("move.title", { defaultValue: "Move" })}</Text>
                <Text style={styles.screenSubtitle}>{filteredSubtitle}</Text>
              </View>
              <View style={styles.headerActions}>
                <IconButton icon={Bell} onPress={() => navigation.navigate("Notifications")} />
                <IconButton icon={Settings} onPress={() => navigation.navigate("Settings")} />
              </View>
            </View>

            <WorkoutOfTheDayCard exercise={workoutOfTheDay} onStart={() => workoutOfTheDay && openExercise(workoutOfTheDay)} />

            <View style={styles.searchShell}>
              <Search color={moveColors.textMuted} size={18} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={t("move.searchExercises", { defaultValue: "Search exercises..." })}
                placeholderTextColor={moveColors.textMuted}
                style={styles.searchInput}
                returnKeyType="search"
              />
              <Video color={moveColors.textMuted} size={18} />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
              {workoutTypes.map((item) => (
                <FilterPill
                  key={item.id}
                  label={t(item.labelKey, { defaultValue: item.fallback })}
                  icon={item.icon}
                  selected={selectedWorkoutType === item.id}
                  onPress={() => {
                    HapticService.selection();
                    setSelectedWorkoutType(item.id);
                  }}
                />
              ))}
            </ScrollView>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{t("move.exerciseLibrary", { defaultValue: "Exercise Library" })}</Text>
              <Text style={styles.sectionCount}>{t("move.exerciseCount", { count: exercises.length, defaultValue: `${exercises.length} exercises` })}</Text>
            </View>

            {error ? (
              <BlurView intensity={20} tint="dark" style={styles.errorCard}>
                <Text style={styles.errorTitle}>{t("move.loadError", { defaultValue: "Could not load exercises" })}</Text>
                <Text style={styles.errorText}>{error}</Text>
              </BlurView>
            ) : null}
          </View>
        )}
        ListEmptyComponent={(
          <View style={styles.emptyState}>
            {loading ? (
              <>
                <ActivityIndicator color={moveColors.primary} />
                <Text style={styles.emptyText}>{t("move.loadingExercises", { defaultValue: "Loading exercises..." })}</Text>
              </>
            ) : (
              <>
                <Sparkles color={moveColors.primary} size={26} />
                <Text style={styles.emptyTitle}>{t("move.noExercises", { defaultValue: "No exercises found" })}</Text>
                <Text style={styles.emptyText}>{t("move.tryFilters", { defaultValue: "Try another search or filter." })}</Text>
              </>
            )}
          </View>
        )}
        ListFooterComponent={<View style={styles.bottomSpacer} />}
      />
    </AppScreen>
  );
}

function WorkoutOfTheDayCard({ exercise, onStart }: { exercise?: DatasetExercise; onStart: () => void }) {
  const { t } = useTranslation();
  const mediaUrl = exercise?.gifUrl || exercise?.imageUrl || fallbackImageUrl;
  const exerciseCount = exercise ? getWorkoutExerciseCount(exercise) : 4;
  const duration = exercise ? getDurationMinutes(exercise) : 24;

  return (
    <Pressable accessibilityRole="button" disabled={!exercise} onPress={onStart} style={({ pressed }) => [pressed && styles.pressed]}>
      <BlurView intensity={26} tint="light" style={styles.featuredCard}>
        <Image source={{ uri: mediaUrl }} style={styles.featuredImage} />
        <LinearGradient colors={["rgba(10,10,26,0.08)", "rgba(10,10,26,0.84)"]} style={StyleSheet.absoluteFill} />
        <View style={styles.featuredContent}>
          <View style={styles.featuredBadge}>
            <Flame color="#ffb3b0" size={14} fill="#ffb3b0" />
            <Text style={styles.featuredBadgeText}>{t("move.workoutOfTheDay", { defaultValue: "Workout of the Day" })}</Text>
          </View>
          <Text numberOfLines={1} style={styles.featuredTitle}>{exercise?.name ?? t("move.loadingWorkout", { defaultValue: "Loading workout" })}</Text>
          <Text style={styles.featuredMeta}>
            {duration} {t("common.min", { defaultValue: "Min" })} - {formatLabel(exercise?.difficulty ?? "intermediate")} - {exerciseCount} {t("move.exercises", { defaultValue: "Exercises" })}
          </Text>
          <View style={styles.featuredButton}>
            <LinearGradient colors={[moveColors.primary, "#4A00E0"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.featuredButtonGradient}>
              <Play color="#ffffff" size={17} fill="#ffffff" />
              <Text style={styles.featuredButtonText}>{t("move.startNow", { defaultValue: "Start Now" })}</Text>
            </LinearGradient>
          </View>
        </View>
      </BlurView>
    </Pressable>
  );
}

function ExerciseGridCard({
  exercise,
  isFavorite,
  favoriteLabel,
  onFavorite,
  onPress
}: {
  exercise: DatasetExercise;
  isFavorite: boolean;
  favoriteLabel: string;
  onFavorite: () => void;
  onPress: () => void;
}) {
  const mediaUrl = exercise.gifUrl || exercise.imageUrl || fallbackImageUrl;
  const primaryMuscle = exercise.target || exercise.muscleGroup || exercise.bodyPart || "Full body";
  const equipment = exercise.equipment || "Bodyweight";
  const difficultyColor = getDifficultyColor(exercise.difficulty);
  const duration = getDurationMinutes(exercise);
  const calories = getEstimatedCalories(exercise);

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.exerciseCardPressable, pressed && styles.cardPressed]}>
      <BlurView intensity={24} tint="light" style={styles.exerciseCard}>
        <View style={styles.exerciseImageShell}>
          <Image source={{ uri: mediaUrl }} style={styles.exerciseImage} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={favoriteLabel}
            onPress={(event) => {
              event.stopPropagation();
              onFavorite();
            }}
            style={({ pressed }) => [styles.favoriteButton, pressed && styles.pressed]}
          >
            <Heart color={moveColors.primary} fill={isFavorite ? moveColors.primary : "transparent"} size={15} />
          </Pressable>
        </View>
        <View style={styles.exerciseInfo}>
          <Text numberOfLines={2} style={styles.exerciseName}>{exercise.name}</Text>
          <Text numberOfLines={1} style={styles.exerciseMeta}>{formatLabel(primaryMuscle)} - {formatLabel(equipment)}</Text>
          <View style={styles.exerciseFooter}>
            <View style={[styles.levelBadge, { borderColor: difficultyColor.border, backgroundColor: difficultyColor.background }]}>
              <Text style={[styles.levelBadgeText, { color: difficultyColor.text }]}>{formatLabel(exercise.difficulty)}</Text>
            </View>
            <View style={styles.durationRow}>
              <Clock3 color={moveColors.textMuted} size={11} />
              <Text style={styles.durationText}>{duration}m - {calories} cal</Text>
            </View>
          </View>
          <View style={styles.cardArrow}>
            <ChevronRight color={moveColors.textMuted} size={15} />
          </View>
        </View>
      </BlurView>
    </Pressable>
  );
}

function FilterPill({ label, icon: Icon, selected, onPress }: { label: string; icon?: typeof House; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.filterPill, selected && styles.filterPillActive, pressed && styles.pressed]}>
      {Icon ? <Icon color={selected ? moveColors.white : moveColors.textSecondary} size={15} /> : null}
      <Text style={[styles.filterText, selected && styles.filterTextActive]}>{label}</Text>
    </Pressable>
  );
}

function IconButton({ icon: Icon, onPress }: { icon: typeof Bell; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
      <Icon color={moveColors.textPrimary} size={19} />
    </Pressable>
  );
}

function getWorkoutExerciseCount(exercise: DatasetExercise) {
  if (exercise.difficulty === "advanced") return 5;
  if (exercise.difficulty === "intermediate") return 4;
  return 3;
}

function getDurationMinutes(exercise: DatasetExercise) {
  const base = exercise.difficulty === "advanced" ? 32 : exercise.difficulty === "intermediate" ? 24 : 16;
  return base + (exercise.name.length % 4) * 2;
}

function getEstimatedCalories(exercise: DatasetExercise) {
  const base = exercise.difficulty === "advanced" ? 180 : exercise.difficulty === "intermediate" ? 135 : 90;
  return base + (exercise.name.length % 5) * 10;
}

function getDifficultyColor(difficulty: DatasetDifficulty) {
  if (difficulty === "advanced") {
    return {
      text: moveColors.primary,
      border: "rgba(107,56,212,0.24)",
      background: moveColors.primarySoft
    };
  }

  if (difficulty === "intermediate") {
    return {
      text: "#0369A1",
      border: "rgba(56,189,248,0.28)",
      background: "rgba(56,189,248,0.14)"
    };
  }

  return {
    text: moveColors.teal,
    border: "rgba(0,106,97,0.22)",
    background: "rgba(0,106,97,0.1)"
  };
}

function formatLabel(value?: string | null) {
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
  screen: {
    flex: 1,
    paddingHorizontal: 24,
    backgroundColor: moveColors.background
  },
  headerContent: {
    paddingTop: 6,
    paddingBottom: 14
  },
  topBar: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16
  },
  screenTitle: {
    color: moveColors.primary,
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 34
  },
  screenSubtitle: {
    color: moveColors.textSecondary,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18,
    textTransform: "uppercase"
  },
  headerActions: {
    flexDirection: "row",
    gap: 8
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: moveColors.strongBorder,
    borderRadius: 999,
    backgroundColor: moveColors.card,
    shadowColor: "#8B5CF6",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3
  },
  featuredCard: {
    height: 232,
    overflow: "hidden",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: moveColors.border,
    borderRadius: 28,
    backgroundColor: moveColors.card,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 6
  },
  featuredImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover"
  },
  featuredContent: {
    position: "absolute",
    right: 18,
    bottom: 18,
    left: 18
  },
  featuredBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 9,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.24)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.18)"
  },
  featuredBadgeText: {
    color: moveColors.white,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.8,
    lineHeight: 13,
    textTransform: "uppercase"
  },
  featuredTitle: {
    color: "#ffffff",
    fontSize: 26,
    fontWeight: "900",
    lineHeight: 32
  },
  featuredMeta: {
    color: "rgba(255,255,255,0.72)",
    marginTop: 2,
    marginBottom: 14,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20
  },
  featuredButton: {
    width: 154,
    height: 46,
    overflow: "hidden",
    borderRadius: 14,
    shadowColor: moveColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 8
  },
  featuredButtonGradient: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  featuredButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 20
  },
  searchShell: {
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
    paddingHorizontal: 15,
    borderWidth: 1,
    borderColor: moveColors.border,
    borderRadius: 16,
    backgroundColor: moveColors.input
  },
  searchInput: {
    flex: 1,
    color: moveColors.textPrimary,
    fontSize: 15,
    fontWeight: "700",
    padding: 0
  },
  filterRow: {
    gap: 8,
    paddingVertical: 4,
    paddingRight: 16
  },
  filterPill: {
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 15,
    borderWidth: 1,
    borderColor: moveColors.border,
    borderRadius: 999,
    backgroundColor: moveColors.input
  },
  filterPillActive: {
    borderColor: moveColors.primary,
    backgroundColor: moveColors.primary
  },
  filterText: {
    color: moveColors.textSecondary,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.3,
    lineHeight: 16
  },
  filterTextActive: {
    color: "#ffffff"
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
    marginBottom: 12
  },
  sectionTitle: {
    color: moveColors.textPrimary,
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 26
  },
  sectionCount: {
    minWidth: 34,
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    color: moveColors.primary,
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 15,
    textAlign: "center",
    backgroundColor: moveColors.primarySoft
  },
  gridRow: {
    justifyContent: "space-between"
  },
  exerciseCardPressable: {
    width: "48.4%",
    marginBottom: 12
  },
  exerciseCard: {
    minHeight: 214,
    overflow: "hidden",
    padding: 8,
    borderWidth: 1,
    borderColor: moveColors.border,
    borderRadius: 16,
    backgroundColor: moveColors.card,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4
  },
  exerciseImageShell: {
    height: 112,
    overflow: "hidden",
    borderRadius: 12,
    backgroundColor: "rgba(26,26,46,0.04)"
  },
  exerciseImage: {
    width: "100%",
    height: "100%",
    resizeMode: "contain"
  },
  favoriteButton: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: moveColors.border,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.76)"
  },
  levelBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderRadius: 999
  },
  levelBadgeText: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.45,
    lineHeight: 12,
    textTransform: "uppercase"
  },
  exerciseInfo: {
    flex: 1,
    paddingHorizontal: 4,
    paddingTop: 10,
    paddingBottom: 2
  },
  exerciseName: {
    color: moveColors.textPrimary,
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18
  },
  exerciseMeta: {
    color: moveColors.textSecondary,
    marginTop: 4,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.45,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  exerciseFooter: {
    marginTop: "auto",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingRight: 21
  },
  durationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minWidth: 0
  },
  durationText: {
    color: moveColors.textMuted,
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 13
  },
  cardArrow: {
    position: "absolute",
    right: 2,
    bottom: 3,
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: "rgba(26,26,46,0.04)"
  },
  emptyState: {
    minHeight: 260,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 28,
    borderWidth: 1,
    borderColor: moveColors.border,
    borderRadius: 24,
    backgroundColor: moveColors.card
  },
  emptyTitle: {
    color: moveColors.textPrimary,
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 24,
    textAlign: "center"
  },
  emptyText: {
    color: moveColors.textSecondary,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
    textAlign: "center"
  },
  errorCard: {
    gap: 5,
    overflow: "hidden",
    marginBottom: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.22)",
    borderRadius: 16,
    backgroundColor: "rgba(248,113,113,0.1)"
  },
  errorTitle: {
    color: "#B45309",
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 19
  },
  errorText: {
    color: moveColors.textSecondary,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 17
  },
  bottomSpacer: {
    height: 112
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.985 }]
  },
  cardPressed: {
    opacity: 0.88,
    transform: [{ translateY: -2 }, { scale: 1.01 }]
  }
});
