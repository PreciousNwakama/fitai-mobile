import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import { Bell, Building2, ChevronRight, Dumbbell, Heart, House, Play, Search, Settings, SlidersHorizontal, Sparkles, Zap } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ListRenderItemInfo,
  type StyleProp,
  type ViewStyle
} from "react-native";
import { useTranslation } from "react-i18next";

import { AppScreen } from "../components";
import type { RootStackParamList } from "../navigation";
import { exerciseService, type DatasetDifficulty, type DatasetExercise, type DatasetWorkoutType } from "../services/ExerciseService";
import { HapticService } from "../services/HapticService";
import { SoundService } from "../services/SoundService";

const fallbackImageUrl = "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=80";
const workoutHeroImageUrl = "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=1100&q=82";

const moveColors = {
  background: "#F0F4F8",
  card: "#FFFFFF",
  cardSoft: "#F8FAFC",
  primary: "#0A1E3D",
  primaryLight: "#1A365D",
  accent: "#3B82F6",
  purple: "#8B5CF6",
  success: "#10B981",
  warning: "#F59E0B",
  danger: "#EF4444",
  muted: "#64748B",
  border: "#E8EDF5"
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
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedWorkoutType, setSelectedWorkoutType] = useState<WorkoutTypeFilter>("all");
  const [workoutOfTheDay, setWorkoutOfTheDay] = useState<DatasetExercise | undefined>();
  const [exercises, setExercises] = useState<DatasetExercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const filteredSubtitle = useMemo(() => {
    const type = workoutTypes.find((item) => item.id === selectedWorkoutType);
    return t(type?.labelKey ?? "move.all", { defaultValue: type?.fallback ?? "All" });
  }, [selectedWorkoutType, t]);
  const exerciseCountLabel = useMemo(() => formatExerciseCount(exercises.length), [exercises.length]);

  const loadExercises = useCallback(async (isRefresh = false) => {
    setError(undefined);
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const [dailyExercise, exerciseResults] = await Promise.all([
        exerciseService.getWorkoutOfTheDay(),
        exerciseService.getExercisesWithFilters({
          workoutType: selectedWorkoutType,
          search: searchQuery,
          limit: 1324
        })
      ]);

      setWorkoutOfTheDay(dailyExercise ?? exerciseResults[0]);
      setExercises(exerciseResults);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t("common.error", { defaultValue: "Something went wrong." }));
      setExercises([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [searchQuery, selectedWorkoutType, t]);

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

  const resetFilters = useCallback(() => {
    HapticService.selection();
    setSearchQuery("");
    setSelectedWorkoutType("all");
  }, []);

  function renderExercise({ item }: ListRenderItemInfo<DatasetExercise>) {
    return <ExerciseGridCard exercise={item} onPress={() => openExercise(item)} />;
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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={moveColors.accent} />}
        ListHeaderComponent={(
          <View style={styles.headerContent}>
            <View style={styles.topBar}>
              <View style={styles.headerBrand}>
                <LinearGradient colors={[moveColors.accent, moveColors.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.logoIcon}>
                  <Dumbbell color="#ffffff" size={19} />
                </LinearGradient>
                <View>
                  <Text style={styles.screenTitle}>{t("move.title", { defaultValue: "Move" })}</Text>
                  <Text style={styles.screenSubtitle}>{filteredSubtitle}</Text>
                </View>
              </View>
              <View style={styles.headerActions}>
                <IconButton icon={Bell} onPress={() => navigation.navigate("Notifications")} />
                <IconButton icon={Settings} onPress={() => navigation.navigate("Settings")} />
              </View>
            </View>

            <View style={styles.statsRow}>
              <MoveStat icon="🔥" value={workoutOfTheDay ? String(getEstimatedCalories(workoutOfTheDay)) : "486"} label={t("move.calories", { defaultValue: "Calories" })} />
              <MoveStat icon="💪" value={workoutOfTheDay ? String(getDurationMinutes(workoutOfTheDay)) : "45"} label={t("move.minActive", { defaultValue: "Min Active" })} />
              <MoveStat icon="🏃" value={exerciseCountLabel} label={t("move.exercises", { defaultValue: "Exercises" })} />
            </View>

            <WorkoutOfTheDayCard exercise={workoutOfTheDay} onStart={() => workoutOfTheDay && openExercise(workoutOfTheDay)} />

            <View style={styles.searchShell}>
              <Search color={moveColors.muted} size={22} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={t("move.searchExercises", { defaultValue: "Search exercises, routines..." })}
                placeholderTextColor={moveColors.muted}
                style={styles.searchInput}
                returnKeyType="search"
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("move.resetFilters", { defaultValue: "Reset filters" })}
                onPress={resetFilters}
                style={({ pressed }) => [styles.searchFilterButton, pressed && styles.pressed]}
              >
                <SlidersHorizontal color={searchQuery || selectedWorkoutType !== "all" ? moveColors.accent : moveColors.muted} size={19} />
              </Pressable>
            </View>

            <View style={styles.filterRow}>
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
            </View>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{t("move.recommended", { defaultValue: "Recommended" })}</Text>
              <Text style={styles.sectionCount}>{t("move.exerciseCount", { count: exerciseCountLabel, defaultValue: `${exerciseCountLabel} exercises` })}</Text>
            </View>

            {error ? (
              <View style={styles.errorCard}>
                <Text style={styles.errorTitle}>{t("move.loadError", { defaultValue: "Could not load exercises" })}</Text>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}
          </View>
        )}
        ListEmptyComponent={(
          <View style={styles.emptyState}>
            {loading ? (
              <>
                <ActivityIndicator color={moveColors.accent} />
                <Text style={styles.emptyText}>{t("move.loadingExercises", { defaultValue: "Loading exercises..." })}</Text>
              </>
            ) : (
              <>
                <Sparkles color={moveColors.accent} size={26} />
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

function MoveStat({ icon, value, label }: { icon: string; value: string; label: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statIcon}>{icon}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function PulseDot() {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1500,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1500,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true
        })
      ])
    );

    animation.start();
    return () => animation.stop();
  }, [pulse]);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.78] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.48] });

  return <Animated.View style={[styles.pulseDot, { opacity, transform: [{ scale }] }]} />;
}

function AnimatedGlassPanel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const sheenProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(sheenProgress, {
          toValue: 1,
          duration: 5600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true
        }),
        Animated.delay(1400),
        Animated.timing(sheenProgress, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true
        })
      ])
    );

    animation.start();
    return () => animation.stop();
  }, [sheenProgress]);

  const translateX = sheenProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-190, 260]
  });

  return (
    <View style={[styles.glassPanel, style]}>
      <Animated.View pointerEvents="none" style={[styles.glassSheen, { transform: [{ translateX }, { rotate: "14deg" }] }]}>
        <LinearGradient colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.54)", "rgba(255,255,255,0)"]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={styles.glassSheenGradient} />
      </Animated.View>
      {children}
    </View>
  );
}

function WorkoutOfTheDayCard({ exercise, onStart }: { exercise?: DatasetExercise; onStart: () => void }) {
  const { t } = useTranslation();
  const mediaUrl = exercise?.imageUrl || workoutHeroImageUrl;
  const exerciseCount = exercise ? getWorkoutExerciseCount(exercise) : 4;
  const duration = exercise ? getDurationMinutes(exercise) : 45;

  return (
    <Pressable accessibilityRole="button" disabled={!exercise} onPress={onStart} style={({ pressed }) => [pressed && styles.pressed]}>
      <View style={styles.featuredCard}>
        <Image source={{ uri: mediaUrl }} style={styles.featuredImage} />
        <LinearGradient colors={["rgba(10,30,61,0.06)", "rgba(10,30,61,0.88)"]} style={StyleSheet.absoluteFill} />
        <View style={styles.featuredContent}>
          <View style={styles.featuredBadge}>
            <PulseDot />
            <Text style={styles.featuredBadgeText}>{t("move.workoutOfTheDay", { defaultValue: "Workout of the Day" })}</Text>
          </View>
          <Text numberOfLines={1} style={styles.featuredTitle}>{exercise?.name ?? t("move.loadingWorkout", { defaultValue: "Loading workout" })}</Text>
          <Text style={styles.featuredMeta}>
            {duration} {t("common.min", { defaultValue: "Min" })} - {formatLabel(exercise?.difficulty ?? "intermediate")} - {exerciseCount} {t("move.exercises", { defaultValue: "Exercises" })}
          </Text>
          <View style={styles.featuredButton}>
            <LinearGradient colors={[moveColors.accent, moveColors.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.featuredButtonGradient}>
              <Play color="#ffffff" size={17} fill="#ffffff" />
              <Text style={styles.featuredButtonText}>{t("move.startNow", { defaultValue: "Start Now" })}</Text>
            </LinearGradient>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

function ExerciseGridCard({ exercise, onPress }: { exercise: DatasetExercise; onPress: () => void }) {
  const mediaUrl = exercise.gifUrl || exercise.imageUrl || fallbackImageUrl;
  const primaryMuscle = exercise.target || exercise.muscleGroup || exercise.bodyPart || "Full body";
  const equipment = exercise.equipment || "Bodyweight";
  const difficultyColor = getDifficultyColor(exercise.difficulty);
  const duration = getDurationMinutes(exercise);
  const calories = getEstimatedCalories(exercise);

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.exerciseCardPressable, pressed && styles.cardPressed]}>
      <AnimatedGlassPanel style={styles.exerciseCard}>
        <View style={styles.exerciseImageShell}>
          <Image source={{ uri: mediaUrl }} style={styles.exerciseImage} />
          <Pressable accessibilityRole="button" onPress={() => HapticService.selection()} style={({ pressed }) => [styles.favoriteButton, pressed && styles.pressed]}>
            <Heart color={moveColors.danger} size={16} />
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
              <ChevronRight color={moveColors.muted} size={17} />
              <Text style={styles.durationText}>{duration}m - {calories} cal</Text>
            </View>
          </View>
        </View>
      </AnimatedGlassPanel>
    </Pressable>
  );
}

function FilterPill({ label, icon: Icon, selected, onPress }: { label: string; icon?: typeof House; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.filterPill, selected && styles.filterPillActive, pressed && styles.pressed]}>
      {Icon ? <Icon color={selected ? "#ffffff" : moveColors.muted} size={15} /> : null}
      <Text style={[styles.filterText, selected && styles.filterTextActive]}>{label}</Text>
    </Pressable>
  );
}

function IconButton({ icon: Icon, onPress }: { icon: typeof Bell; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
      <Icon color={moveColors.muted} size={19} />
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

function formatExerciseCount(count: number) {
  if (count >= 1000) {
    return "1000+";
  }

  return String(count);
}

function getDifficultyColor(difficulty: DatasetDifficulty) {
  if (difficulty === "advanced") {
    return {
      text: moveColors.purple,
      border: "rgba(139,92,246,0.2)",
      background: "rgba(139,92,246,0.1)"
    };
  }

  if (difficulty === "intermediate") {
    return {
      text: moveColors.accent,
      border: "rgba(59,130,246,0.2)",
      background: "rgba(59,130,246,0.1)"
    };
  }

  return {
    text: moveColors.success,
    border: "rgba(16,185,129,0.2)",
    background: "rgba(16,185,129,0.1)"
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
    paddingHorizontal: 16,
    backgroundColor: moveColors.background
  },
  headerContent: {
    paddingTop: 8,
    paddingBottom: 14
  },
  topBar: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18
  },
  headerBrand: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  logoIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13
  },
  screenTitle: {
    color: moveColors.primary,
    fontSize: 23,
    fontWeight: "900",
    lineHeight: 29
  },
  screenSubtitle: {
    color: moveColors.muted,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 17,
    textTransform: "uppercase"
  },
  headerActions: {
    flexDirection: "row",
    gap: 10
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 20
  },
  statCard: {
    flex: 1,
    minHeight: 92,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: moveColors.card,
    shadowColor: moveColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 5
  },
  statIcon: {
    fontSize: 25,
    marginBottom: 3
  },
  statValue: {
    color: moveColors.primary,
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 25
  },
  statLabel: {
    marginTop: 2,
    color: moveColors.muted,
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center"
  },
  featuredCard: {
    height: 248,
    overflow: "hidden",
    marginBottom: 20,
    borderRadius: 20,
    backgroundColor: moveColors.card,
    shadowColor: moveColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 30,
    elevation: 8
  },
  featuredImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover"
  },
  featuredContent: {
    position: "absolute",
    right: 20,
    bottom: 20,
    left: 20
  },
  featuredBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 9,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.9)"
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: moveColors.success
  },
  featuredBadgeText: {
    color: moveColors.accent,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: 14,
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
    width: "100%",
    height: 48,
    overflow: "hidden",
    borderRadius: 14,
    shadowColor: moveColors.accent,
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
    height: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: moveColors.card,
    shadowColor: moveColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 5
  },
  searchInput: {
    flex: 1,
    color: moveColors.primary,
    fontSize: 15,
    fontWeight: "700",
    padding: 0
  },
  searchFilterButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  filterRow: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 4
  },
  filterPill: {
    flex: 1,
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: moveColors.card,
    shadowColor: moveColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 4
  },
  filterPillActive: {
    backgroundColor: moveColors.primary,
    shadowOpacity: 0.18
  },
  filterText: {
    color: moveColors.muted,
    fontSize: 11,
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
    color: moveColors.primary,
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 24
  },
  sectionCount: {
    minWidth: 34,
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    color: moveColors.accent,
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 15,
    textAlign: "center",
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  gridRow: {
    justifyContent: "space-between"
  },
  exerciseCardPressable: {
    width: "48.25%",
    marginBottom: 14
  },
  glassPanel: {
    overflow: "hidden",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.82)",
    shadowColor: moveColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 5
  },
  glassSheen: {
    position: "absolute",
    top: -30,
    bottom: -30,
    width: 90,
    opacity: 0.58
  },
  glassSheenGradient: {
    flex: 1
  },
  exerciseCard: {
    height: 222
  },
  exerciseImageShell: {
    height: 132,
    overflow: "hidden",
    backgroundColor: moveColors.border
  },
  exerciseImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover"
  },
  favoriteButton: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.88)"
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
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 14
  },
  exerciseName: {
    color: moveColors.primary,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 18
  },
  exerciseMeta: {
    color: moveColors.muted,
    marginTop: 4,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  exerciseFooter: {
    marginTop: "auto",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  durationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minWidth: 0
  },
  durationText: {
    color: moveColors.muted,
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 13
  },
  emptyState: {
    minHeight: 260,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 28
  },
  emptyTitle: {
    color: moveColors.primary,
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 24,
    textAlign: "center"
  },
  emptyText: {
    color: moveColors.muted,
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
    borderColor: "rgba(255,107,107,0.22)",
    borderRadius: 16,
    backgroundColor: "rgba(239,68,68,0.08)"
  },
  errorTitle: {
    color: moveColors.danger,
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 19
  },
  errorText: {
    color: moveColors.muted,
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
