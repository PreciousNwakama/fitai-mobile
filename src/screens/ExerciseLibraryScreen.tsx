import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Bell, ChevronLeft, Filter, Heart, Search, Sparkles } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";

import { AppScreen } from "../components";
import type { RootStackParamList } from "../navigation";
import { exercises, workoutRoutines, type Exercise, type WorkoutDifficulty } from "../services/WorkoutService";
import { HapticService } from "../services/HapticService";
import { SoundService } from "../services/SoundService";
import { localizeDifficulty, localizeEquipment, localizeExerciseName, localizeMuscle } from "../utils/workoutLocalization";

type MuscleFilter = "All Muscles" | "Chest" | "Back" | "Legs" | "Shoulders" | "Core" | "Cardio";
type DifficultyFilter = "Beginner" | "Intermediate" | "Expert";

type ExerciseLibraryItem = Exercise & {
  primaryMuscle: MuscleFilter;
  difficulty: DifficultyFilter;
  imageUrl: string;
};

const muscleFilters: MuscleFilter[] = ["All Muscles", "Chest", "Back", "Legs", "Shoulders", "Core", "Cardio"];
const difficultyFilters: DifficultyFilter[] = ["Beginner", "Intermediate", "Expert"];

const exerciseImages = [
  "https://lh3.googleusercontent.com/aida-public/AB6AXuC932Si6Cx0VHomJhU4tU4L7wgz9LjW18Fu6-uYUMjwQGTLSPQDqZgYr8SQ39hNnPL0JHiaCSNwrmWMuZlQ6bLINsaozQllHoPt67nvMHQV4X-6U5RzJkUFgz-TZmp4Itr1yGE77FdOLK0wP40U9rxonlaMqEdXuXMbStCo79QiFceYsv2OqS3dNRpblYGa_emQejVisHfdVd9pgEoubnMpuHDAu-S8YSIdJIye9UHHkLF5L81fuxGinErl_6Fapnxflnz914mitRo",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuBnjKLdHAEHBCNJRJi6WaVonov0WoN6UD_8mcKyjT-1F1koxInmw3Uu7VgEQhTKPGxJ1YKnbeWGNMWXhRa0uQD7f_8o1G-Mihu8lgtOsA2R6ufcRGi4J43qmbc78cGbKEvLFpqk-NPY66QmE0bpP4MX76RkbjHU79zJQMJjToM3svIjigjKX4dE3bmMQa8s06dy4OKudsL01WPPmk7oK6WG70-hEjhwZTgjZ4Sz6k9ORkwriG6vUYSmcg3yhukcCIoCxbbhqY-kJxU",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuBOraTdHdWRN0q_74BbIHgpuLMHxXAs6p8k6I4dSEHQ9nlR1xSS96UnkBRvSrqWmwmphJu0Dt0AOoE4oHMaplIzYH5_6mJulKM3nLrX7EMzgGKkTkXWxz309AnwOsZfVfoIfPeLcRVcgR25YeOhCbS96MYE__4JpBuVTERhdiyfF4ZdTHKKFHpZr5mQeX5kJwYbJisMdtq6gHR5iXhNkKDm3v7V6ae5PRRhREEwaQEF5QspYL1-oT_lJURWQOIeZDGtGNUY-5Fhy8Y",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuDndfwyvIN_7ew3aqvk6mOJ2umBnpNhiCd_AKkb4bru1CgcZ44wOhqe1LkuOj3V1DapZlXh_R92CBE0YR-Ga_hZXl2GcyXZ62S2vubljYh4ila2GHN2fQiS8PiAowNW0LXYnO4wX3XlNEcjMqwmNnnqbyNBwMfuXp_AiBpy4ES_Rw4U2z9r4Z7XZAlTbFX5OxTmK0TQLnsPZFsJK4uQaA7n2f2DSbfCmYKtbc_5oVjwlm-Z9doKNpyt96y0NPJctp6wEBLQZVMByd0",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuAGi2IHjhV_dgo4060TDzKcKCWWn_WonobvFHz2UWkTrADLkEw5m0j7uXrQtvVuw1PlDHI-pDTxTd-YomSPm_1TuC40-fJ3BaVolvo1Lv8REo1OH11GifWK54e7J2dX3ZCPkRzZYZkQPsHiPPcq4lxdPVrn3DYNC3zqASEvPakMGCjVMlLuEcxMTuAG-mM-DKFwwQb6fGxcQohzo12UJlIqUbrpn3E81DliGFeOq0bGHKpF28w9cELOX661nYs4ajfzNCKA1pTxv54",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuAwjeg6y1x0kerpZpTbKK6ECAr0YZ0QEWfDaIrswCJc4fGg9AMMIbjHwF2PT-B6B3T-iaE2NyaJw05xF7WHMnAV7RJ_OVFxTjWvYGiDIT7_HzqBV1T67R3dcwg3CN_9VX47-Ng1a1pvZrimV8SRD--iAaM78byYGiXMj2hH3zUxFLupw9-FnCRktyzMpkro69U7y240c69ReaR-5X0xiaMeYItaRM_G4us8Z1j9HqjLrGvItOfxJwb62csWpg4hYF0O3_6y_jXjHvY"
];

const avatarUrl = "https://lh3.googleusercontent.com/aida-public/AB6AXuC74KrsL5EWxUKwWmAPOIGTItEOjZbkHXC4xNzoODxRPZ22_Es7BZBviR71OuWBonOgcp2g8KZmMAY_yETYT4NNbTp2HkFS-V7OWs0aSc3IUNB27CQvtscFraegQP9KFrGJMjiWNk_IlxX7IFIdJR4mYc15Xm0C_B4XC-kSK7cg0esONjS9dqFC5acODIG_O1BJfmp9om1b2X-8U_1N_a0IRIdwq_Abs-O2_3sPrcJ8APTBDlQ_HXInLJWUW85ZtzNLQ3cskZuw3iw";

export function ExerciseLibraryScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleFilter>("All Muscles");
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyFilter>("Beginner");
  const [favorites, setFavorites] = useState<Set<string>>(() => new Set());

  const libraryItems = useMemo(() => exercises.map(toLibraryItem), []);
  const filteredExercises = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return libraryItems.filter((exercise) => {
      const matchesSearch = !query || [
        exercise.name,
        localizeExerciseName(i18n.language, exercise.id, exercise.name),
        exercise.primaryMuscle,
        localizeLibraryMuscle(i18n.language, exercise.primaryMuscle),
        exercise.equipment,
        localizeEquipment(i18n.language, exercise.equipment),
        ...exercise.muscle_group.flatMap((muscle) => [muscle, localizeMuscle(i18n.language, muscle)])
      ].join(" ").toLowerCase().includes(query);
      const matchesMuscle = selectedMuscle === "All Muscles" || exercise.primaryMuscle === selectedMuscle;
      const matchesDifficulty = exercise.difficulty === selectedDifficulty;

      return matchesSearch && matchesMuscle && matchesDifficulty;
    });
  }, [i18n.language, libraryItems, searchQuery, selectedDifficulty, selectedMuscle]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 350);
  }, []);

  function openExercise(item: ExerciseLibraryItem) {
    HapticService.impactLight();
    const routine = findRoutineForExercise(item.id);
    navigation.navigate("ExerciseDetail", {
      routineId: routine?.routineId,
      exerciseId: item.id,
      exerciseIndex: routine?.exerciseIndex
    });
  }

  function toggleFavorite(exerciseId: string) {
    HapticService.selection();
    SoundService.play("tap");
    setFavorites((current) => {
      const next = new Set(current);
      if (next.has(exerciseId)) {
        next.delete(exerciseId);
      } else {
        next.add(exerciseId);
      }
      return next;
    });
  }

  return (
    <AppScreen scroll={false} contentStyle={styles.container}>
      <FlatList
        data={filteredExercises}
        keyExtractor={(item) => item.id}
        numColumns={2}
        showsVerticalScrollIndicator={false}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#cebdff" />}
        ListHeaderComponent={
          <View style={styles.headerContent}>
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
                  <ChevronLeft color="#cebdff" size={22} />
                </Pressable>
                <View style={styles.avatarContainer}>
                  <Image source={{ uri: avatarUrl }} style={styles.avatar} />
                </View>
                <Text style={styles.headerTitle}>{t("exerciseLibrary.title")}</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={() => HapticService.selection()} style={({ pressed }) => [styles.notificationButton, pressed && styles.pressed]}>
                <Bell color="#cebdff" size={19} />
              </Pressable>
            </View>

            <View style={styles.searchContainer}>
              <BlurView intensity={22} tint="dark" style={styles.searchBar}>
                <Search color="rgba(255,255,255,0.48)" size={18} />
                <TextInput
                  style={styles.searchInput}
                  placeholder={t("exerciseLibrary.search")}
                  placeholderTextColor="rgba(255,255,255,0.42)"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
                <Filter color="#cebdff" size={18} />
              </BlurView>
            </View>

            <FlatList
              horizontal
              data={muscleFilters}
              keyExtractor={(item) => item}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterContent}
              renderItem={({ item }) => (
                <Pill
                  label={t(getMuscleTranslationKey(item))}
                  selected={selectedMuscle === item}
                  onPress={() => {
                    HapticService.selection();
                    setSelectedMuscle(item);
                  }}
                />
              )}
            />

            <View style={styles.difficultyContainer}>
              {difficultyFilters.map((difficulty) => (
                <Pressable
                  key={difficulty}
                  accessibilityRole="button"
                  accessibilityState={{ selected: selectedDifficulty === difficulty }}
                  onPress={() => {
                    HapticService.selection();
                    setSelectedDifficulty(difficulty);
                  }}
                  style={({ pressed }) => [styles.difficultyPill, selectedDifficulty === difficulty && styles.difficultyPillActive, pressed && styles.pressed]}
                >
                  <Text style={[styles.difficultyPillText, selectedDifficulty === difficulty && styles.difficultyPillTextActive]}>{t(getDifficultyTranslationKey(difficulty))}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <ExerciseCard
            item={item}
            favorite={favorites.has(item.id)}
            onPress={() => openExercise(item)}
            onToggleFavorite={() => toggleFavorite(item.id)}
          />
        )}
        ListEmptyComponent={
          <BlurView intensity={18} tint="dark" style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>{t("exerciseLibrary.noMatch", { defaultValue: "No match" })}</Text>
            <Text style={styles.emptyTitle}>{t("exerciseLibrary.noExercises")}</Text>
            <Text style={styles.emptySubtitle}>{t("exerciseLibrary.tryAdjusting")}</Text>
          </BlurView>
        }
        ListFooterComponent={<View style={styles.bottomSpacer} />}
      />

      <Pressable accessibilityRole="button" onPress={() => HapticService.selection()} style={({ pressed }) => [styles.aiOrb, pressed && styles.pressed]}>
        <View style={styles.aiOrbGlow} />
        <BlurView intensity={30} tint="dark" style={styles.aiOrbBlur}>
          <Sparkles color="#cebdff" size={27} />
        </BlurView>
      </Pressable>
    </AppScreen>
  );
}

function Pill({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={({ pressed }) => [styles.filterPill, selected && styles.filterPillActive, pressed && styles.pressed]}>
      <Text style={[styles.filterPillText, selected && styles.filterPillTextActive]}>{label}</Text>
    </Pressable>
  );
}

function ExerciseCard({
  item,
  favorite,
  onPress,
  onToggleFavorite
}: {
  item: ExerciseLibraryItem;
  favorite: boolean;
  onPress: () => void;
  onToggleFavorite: () => void;
}) {
  const { i18n } = useTranslation();
  const [imageFailed, setImageFailed] = useState(false);
  const difficultyColor = getDifficultyColor(item.difficulty);
  const exerciseName = localizeExerciseName(i18n.language, item.id, item.name);

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.exerciseCard, pressed && styles.cardPressed]}>
      <View style={styles.exerciseImageContainer}>
        {imageFailed ? (
          <LinearGradient colors={["rgba(108,60,225,0.64)", "rgba(71,214,255,0.28)"]} style={StyleSheet.absoluteFill} />
        ) : (
          <Image source={{ uri: item.imageUrl }} onError={() => setImageFailed(true)} style={styles.exerciseImage} />
        )}
        <LinearGradient colors={["rgba(10,10,26,0)", "rgba(10,10,26,0.58)"]} style={StyleSheet.absoluteFill} />
        <Pressable accessibilityRole="button" onPress={onToggleFavorite} style={({ pressed }) => [styles.favoriteButton, pressed && styles.pressed]}>
          <Heart color={favorite ? "#ffb3b0" : "#ffffff"} fill={favorite ? "#ffb3b0" : "transparent"} size={16} />
        </Pressable>
      </View>
      <View style={styles.exerciseInfo}>
        <Text numberOfLines={1} style={styles.exerciseMuscle}>{localizeLibraryMuscle(i18n.language, item.primaryMuscle)} · {localizeEquipment(i18n.language, item.equipment)}</Text>
        <Text numberOfLines={2} style={styles.exerciseName}>{exerciseName}</Text>
        <View style={styles.exerciseBadge}>
          <Text style={[styles.exerciseBadgeText, { color: difficultyColor }]}>{localizeLibraryDifficulty(i18n.language, item.difficulty).toUpperCase()}</Text>
        </View>
      </View>
    </Pressable>
  );
}

function toLibraryItem(exercise: Exercise, index: number): ExerciseLibraryItem {
  return {
    ...exercise,
    primaryMuscle: getPrimaryMuscle(exercise),
    difficulty: getExerciseDifficulty(exercise.id),
    imageUrl: exerciseImages[index % exerciseImages.length]
  };
}

function getPrimaryMuscle(exercise: Exercise): MuscleFilter {
  const muscles = exercise.muscle_group.map((muscle) => muscle.toLowerCase());
  if (muscles.some((muscle) => ["chest", "triceps"].includes(muscle))) return "Chest";
  if (muscles.some((muscle) => ["back", "biceps"].includes(muscle))) return "Back";
  if (muscles.some((muscle) => ["quads", "glutes", "hamstrings", "calves", "legs"].includes(muscle))) return "Legs";
  if (muscles.includes("shoulders")) return "Shoulders";
  if (muscles.some((muscle) => ["core", "obliques"].includes(muscle))) return "Core";
  if (muscles.includes("cardio")) return "Cardio";
  return "Core";
}

function getExerciseDifficulty(exerciseId: string): DifficultyFilter {
  const routine = workoutRoutines.find((candidate) => candidate.exercises.some((entry) => entry.exercise_id === exerciseId));
  return mapDifficulty(routine?.difficulty);
}

function mapDifficulty(difficulty?: WorkoutDifficulty): DifficultyFilter {
  if (difficulty === "advanced") return "Expert";
  if (difficulty === "intermediate") return "Intermediate";
  return "Beginner";
}

function findRoutineForExercise(exerciseId: string) {
  for (const routine of workoutRoutines) {
    const exerciseIndex = routine.exercises.findIndex((entry) => entry.exercise_id === exerciseId);
    if (exerciseIndex >= 0) {
      return { routineId: routine.id, exerciseIndex };
    }
  }

  return undefined;
}

function getDifficultyColor(difficulty: DifficultyFilter) {
  switch (difficulty) {
    case "Beginner":
      return "#00f5a0";
    case "Intermediate":
      return "#47d6ff";
    case "Expert":
      return "#ff6b6b";
  }
}

function getMuscleTranslationKey(value: MuscleFilter) {
  switch (value) {
    case "All Muscles":
      return "exerciseLibrary.allMuscles";
    case "Chest":
      return "exerciseLibrary.chest";
    case "Back":
      return "exerciseLibrary.back";
    case "Legs":
      return "exerciseLibrary.legs";
    case "Shoulders":
      return "exerciseLibrary.shoulders";
    case "Core":
      return "exerciseLibrary.core";
    case "Cardio":
      return "exerciseLibrary.cardio";
  }
}

function localizeLibraryMuscle(language: string, value: MuscleFilter) {
  if (value === "All Muscles") {
    return "All Muscles";
  }

  return localizeMuscle(language, value.toLowerCase());
}

function getDifficultyTranslationKey(value: DifficultyFilter) {
  switch (value) {
    case "Beginner":
      return "exerciseLibrary.beginner";
    case "Intermediate":
      return "exerciseLibrary.intermediate";
    case "Expert":
      return "exerciseLibrary.expert";
  }
}

function localizeLibraryDifficulty(language: string, value: DifficultyFilter) {
  if (value === "Expert") {
    return localizeDifficulty(language, "advanced");
  }

  return localizeDifficulty(language, value.toLowerCase());
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 0
  },
  listContent: {
    paddingBottom: 120
  },
  headerContent: {
    paddingBottom: 16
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
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  backButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  avatarContainer: {
    width: 32,
    height: 32,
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
    flex: 1,
    color: "#cebdff",
    fontSize: 23,
    fontWeight: "800",
    lineHeight: 29
  },
  notificationButton: {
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
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    overflow: "hidden",
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.04)"
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    color: "#e7e0ee",
    fontSize: 16,
    lineHeight: 22,
    padding: 0
  },
  filterContent: {
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 4,
    marginBottom: 12
  },
  filterPill: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 16,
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
  difficultyContainer: {
    flexDirection: "row",
    alignSelf: "flex-start",
    gap: 2,
    marginHorizontal: 20,
    padding: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  difficultyPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12
  },
  difficultyPillActive: {
    backgroundColor: "#6c3ce1"
  },
  difficultyPillText: {
    color: "rgba(255,255,255,0.52)",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: 16,
    textTransform: "uppercase"
  },
  difficultyPillTextActive: {
    color: "#ffffff"
  },
  gridRow: {
    gap: 12,
    paddingHorizontal: 20
  },
  exerciseCard: {
    flex: 1,
    overflow: "hidden",
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  cardPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.985 }]
  },
  exerciseImageContainer: {
    position: "relative",
    aspectRatio: 1,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.04)"
  },
  exerciseImage: {
    width: "100%",
    height: "100%"
  },
  favoriteButton: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    borderRadius: 999,
    backgroundColor: "rgba(10,10,26,0.46)"
  },
  exerciseInfo: {
    gap: 5,
    padding: 12
  },
  exerciseMuscle: {
    color: "#47d6ff",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
    lineHeight: 14,
    textTransform: "uppercase"
  },
  exerciseName: {
    minHeight: 40,
    color: "#e7e0ee",
    fontSize: 16,
    fontWeight: "800",
    lineHeight: 20
  },
  exerciseBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: "rgba(0,0,0,0.24)"
  },
  exerciseBadgeText: {
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 14
  },
  emptyContainer: {
    alignItems: "center",
    gap: 8,
    overflow: "hidden",
    marginHorizontal: 20,
    marginTop: 16,
    padding: 28,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  emptyIcon: {
    color: "#cebdff",
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 22
  },
  emptyTitle: {
    color: "rgba(255,255,255,0.66)",
    fontSize: 18,
    fontWeight: "800",
    lineHeight: 24
  },
  emptySubtitle: {
    color: "rgba(255,255,255,0.42)",
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center"
  },
  aiOrb: {
    position: "absolute",
    right: 24,
    bottom: 100,
    zIndex: 60
  },
  aiOrbGlow: {
    position: "absolute",
    top: -8,
    right: -8,
    bottom: -8,
    left: -8,
    borderRadius: 40,
    backgroundColor: "rgba(108,60,225,0.2)",
    shadowColor: "#6c3ce1",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.28,
    shadowRadius: 20,
    elevation: 4
  },
  aiOrbBlur: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(108,60,225,0.35)",
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.1)"
  },
  bottomSpacer: {
    height: 30
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.985 }]
  }
});
