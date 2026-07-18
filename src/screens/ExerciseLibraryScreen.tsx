import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowUpDown, Bell, ChevronLeft, Heart, Search, SlidersHorizontal, X } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import {
  FlatList,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type GestureResponderEvent,
  type ListRenderItemInfo
} from "react-native";
import { useTranslation } from "react-i18next";

import { AppScreen } from "../components";
import type { RootStackParamList } from "../navigation";
import { exercises, workoutRoutines, type Exercise, type WorkoutDifficulty } from "../services/WorkoutService";
import { HapticService } from "../services/HapticService";
import { SoundService } from "../services/SoundService";
import { localizeDifficulty, localizeEquipment, localizeExerciseName, localizeMuscle } from "../utils/workoutLocalization";

type BodyPartFilter = "all" | "chest" | "back" | "legs" | "arms" | "shoulders";
type EquipmentFilter = "all" | "dumbbells" | "barbell" | "cable" | "bodyweight" | "kettlebell";
type SortOption = "popular" | "name" | "difficulty";

type ExerciseLibraryItem = Exercise & {
  bodyPart: Exclude<BodyPartFilter, "all">;
  difficulty: WorkoutDifficulty;
  imageUrl: string;
  sortScore: number;
};

const libraryColors = {
  background: "#F5F0EB",
  card: "rgba(255,255,255,0.72)",
  input: "rgba(255,255,255,0.4)",
  border: "rgba(255,255,255,0.3)",
  strongBorder: "rgba(0,0,0,0.06)",
  textPrimary: "#1A1A2E",
  textSecondary: "#494454",
  textMuted: "rgba(26,26,46,0.42)",
  primary: "#6B38D4",
  primaryContainer: "#8455EF",
  primarySoft: "rgba(107,56,212,0.1)",
  teal: "#006A61",
  blue: "#006387",
  coral: "#FCA5A5",
  white: "#FFFFFF"
};

const exerciseImages = [
  "https://lh3.googleusercontent.com/aida-public/AB6AXuC932Si6Cx0VHomJhU4tU4L7wgz9LjW18Fu6-uYUMjwQGTLSPQDqZgYr8SQ39hNnPL0JHiaCSNwrmWMuZlQ6bLINsaozQllHoPt67nvMHQV4X-6U5RzJkUFgz-TZmp4Itr1yGE77FdOLK0wP40U9rxonlaMqEdXuXMbStCo79QiFceYsv2OqS3dNRpblYGa_emQejVisHfdVd9pgEoubnMpuHDAu-S8YSIdJIye9UHHkLF5L81fuxGinErl_6Fapnxflnz914mitRo",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuBnjKLdHAEHBCNJRJi6WaVonov0WoN6UD_8mcKyjT-1F1koxInmw3Uu7VgEQhTKPGxJ1YKnbeWGNMWXhRa0uQD7f_8o1G-Mihu8lgtOsA2R6ufcRGi4J43qmbc78cGbKEvLFpqk-NPY66QmE0bpP4MX76RkbjHU79zJQMJjToM3svIjigjKX4dE3bmMQa8s06dy4OKudsL01WPPmk7oK6WG70-hEjhwZTgjZ4Sz6k9ORkwriG6vUYSmcg3yhukcCIoCxbbhqY-kJxU",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuBOraTdHdWRN0q_74BbIHgpuLMHxXAs6p8k6I4dSEHQ9nlR1xSS96UnkBRvSrqWmwmphJu0Dt0AOoE4oHMaplIzYH5_6mJulKM3nLrX7EMzgGKkTkXWxz309AnwOsZfVfoIfPeLcRVcgR25YeOhCbS96MYE__4JpBuVTERhdiyfF4ZdTHKKFHpZr5mQeX5kJwYbJisMdtq6gHR5iXhNkKDm3v7V6ae5PRRhREEwaQEF5QspYL1-oT_lJURWQOIeZDGtGNUY-5Fhy8Y",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuDndfwyvIN_7ew3aqvk6mOJ2umBnpNhiCd_AKkb4bru1CgcZ44wOhqe1LkuOj3V1DapZlXh_R92CBE0YR-Ga_hZXl2GcyXZ62S2vubljYh4ila2GHN2fQiS8PiAowNW0LXYnO4wX3XlNEcjMqwmNnnqbyNBwMfuXp_AiBpy4ES_Rw4U2z9r4Z7XZAlTbFX5OxTmK0TQLnsPZFsJK4uQaA7n2f2DSbfCmYKtbc_5oVjwlm-Z9doKNpyt96y0NPJctp6wEBLQZVMByd0",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuAGi2IHjhV_dgo4060TDzKcKCWWn_WonobvFHz2UWkTrADLkEw5m0j7uXrQtvVuw1PlDHI-pDTxTd-YomSPm_1TuC40-fJ3BaVolvo1Lv8REo1OH11GifWK54e7J2dX3ZCPkRzZYZkQPsHiPPcq4lxdPVrn3DYNC3zqASEvPakMGCjVMlLuEcxMTuAG-mM-DKFwwQb6fGxcQohzo12UJlIqUbrpn3E81DliGFeOq0bGHKpF28w9cELOX661nYs4ajfzNCKA1pTxv54",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuAwjeg6y1x0kerpZpTbKK6ECAr0YZ0QEWfDaIrswCJc4fGg9AMMIbjHwF2PT-B6B3T-iaE2NyaJw05xF7WHMnAV7RJ_OVFxTjWvYGiDIT7_HzqBV1T67R3dcwg3CN_9VX47-Ng1a1pvZrimV8SRD--iAaM78byYGiXMj2hH3zUxFLupw9-FnCRktyzMpkro69U7y240c69ReaR-5X0xiaMeYItaRM_G4us8Z1j9HqjLrGvItOfxJwb62csWpg4hYF0O3_6y_jXjHvY"
];

const bodyPartFilters: Array<{ id: BodyPartFilter; key: string; fallback: string }> = [
  { id: "all", key: "exerciseLibrary.allParts", fallback: "All Parts" },
  { id: "chest", key: "exerciseLibrary.chest", fallback: "Chest" },
  { id: "back", key: "exerciseLibrary.back", fallback: "Back" },
  { id: "legs", key: "exerciseLibrary.legs", fallback: "Legs" },
  { id: "arms", key: "exerciseLibrary.arms", fallback: "Arms" },
  { id: "shoulders", key: "exerciseLibrary.shoulders", fallback: "Shoulders" }
];

const equipmentFilters: Array<{ id: EquipmentFilter; key: string; fallback: string }> = [
  { id: "all", key: "exerciseLibrary.allEquipment", fallback: "All Equipment" },
  { id: "dumbbells", key: "exerciseLibrary.dumbbells", fallback: "Dumbbell" },
  { id: "barbell", key: "exerciseLibrary.barbell", fallback: "Barbell" },
  { id: "cable", key: "exerciseLibrary.cables", fallback: "Cable" },
  { id: "bodyweight", key: "exerciseLibrary.bodyweight", fallback: "Bodyweight" },
  { id: "kettlebell", key: "exerciseLibrary.kettlebell", fallback: "Kettlebell" }
];

const sortOptions: Array<{ id: SortOption; key: string; fallback: string }> = [
  { id: "popular", key: "exerciseLibrary.sortPopular", fallback: "Popular" },
  { id: "name", key: "exerciseLibrary.sortName", fallback: "Name" },
  { id: "difficulty", key: "exerciseLibrary.sortDifficulty", fallback: "Difficulty" }
];

export function ExerciseLibraryScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBodyPart, setSelectedBodyPart] = useState<BodyPartFilter>("all");
  const [selectedEquipment, setSelectedEquipment] = useState<EquipmentFilter>("all");
  const [sortOption, setSortOption] = useState<SortOption>("popular");
  const [sortVisible, setSortVisible] = useState(false);
  const [favorites, setFavorites] = useState<Set<string>>(() => new Set());

  const libraryItems = useMemo(() => exercises.map(toLibraryItem), []);

  const filteredExercises = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = libraryItems.filter((exercise) => {
      const searchable = [
        exercise.name,
        localizeExerciseName(i18n.language, exercise.id, exercise.name),
        exercise.bodyPart,
        getCategoryLabel(i18n.language, exercise),
        exercise.equipment,
        localizeEquipment(i18n.language, exercise.equipment),
        ...exercise.muscle_group.flatMap((muscle) => [muscle, localizeMuscle(i18n.language, muscle)])
      ].join(" ").toLowerCase();

      const matchesSearch = !query || searchable.includes(query);
      const matchesBodyPart = selectedBodyPart === "all" || exercise.bodyPart === selectedBodyPart;
      const matchesEquipment = selectedEquipment === "all" || normalizeEquipment(exercise.equipment) === selectedEquipment;

      return matchesSearch && matchesBodyPart && matchesEquipment;
    });

    return filtered.sort((first, second) => {
      if (sortOption === "name") {
        return localizeExerciseName(i18n.language, first.id, first.name).localeCompare(localizeExerciseName(i18n.language, second.id, second.name));
      }

      if (sortOption === "difficulty") {
        return difficultyRank(first.difficulty) - difficultyRank(second.difficulty);
      }

      return second.sortScore - first.sortScore;
    });
  }, [i18n.language, libraryItems, searchQuery, selectedBodyPart, selectedEquipment, sortOption]);

  const activeSortLabel = t(sortOptions.find((option) => option.id === sortOption)?.key ?? "exerciseLibrary.sortPopular", {
    defaultValue: sortOptions.find((option) => option.id === sortOption)?.fallback ?? "Popular"
  });

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 350);
  }, []);

  const goBack = useCallback(() => {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }

    navigation.navigate("Main", { screen: "Move" });
  }, [navigation]);

  const clearFilters = useCallback(() => {
    HapticService.selection();
    setSelectedBodyPart("all");
    setSelectedEquipment("all");
    setSearchQuery("");
  }, []);

  function openExercise(item: ExerciseLibraryItem) {
    HapticService.impactLight();
    SoundService.play("tap");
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

  function renderExercise({ item }: ListRenderItemInfo<ExerciseLibraryItem>) {
    return (
      <ExerciseCard
        item={item}
        favorite={favorites.has(item.id)}
        onPress={() => openExercise(item)}
        onToggleFavorite={() => toggleFavorite(item.id)}
      />
    );
  }

  return (
    <AppScreen scroll={false} contentStyle={styles.container}>
      <FlatList
        data={filteredExercises}
        keyExtractor={(item) => item.id}
        renderItem={renderExercise}
        numColumns={2}
        showsVerticalScrollIndicator={false}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={libraryColors.primary} />}
        ListHeaderComponent={
          <View style={styles.headerContent}>
            <View style={styles.header}>
              <Pressable accessibilityRole="button" onPress={goBack} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
                <ChevronLeft color={libraryColors.primary} size={23} strokeWidth={2.5} />
              </Pressable>
              <Text numberOfLines={1} style={styles.headerTitle}>{t("exerciseLibrary.title", { defaultValue: "Exercise Library" })}</Text>
              <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Notifications")} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
                <Bell color={libraryColors.textPrimary} size={20} strokeWidth={2.3} />
              </Pressable>
            </View>

            <BlurView intensity={24} tint="light" style={styles.searchBar}>
              <Search color={libraryColors.textMuted} size={18} />
              <TextInput
                style={styles.searchInput}
                placeholder={t("exerciseLibrary.search", { defaultValue: "Search exercises..." })}
                placeholderTextColor={libraryColors.textMuted}
                value={searchQuery}
                onChangeText={setSearchQuery}
                returnKeyType="search"
              />
              <SlidersHorizontal color={libraryColors.primary} size={18} strokeWidth={2.3} />
            </BlurView>

            <View style={styles.filtersHeader}>
              <Text style={styles.filtersTitle}>{t("exerciseLibrary.quickFilters", { defaultValue: "Quick Filters" })}</Text>
              <Pressable accessibilityRole="button" onPress={clearFilters} style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}>
                <Text style={styles.clearText}>{t("common.clearAll", { defaultValue: "Clear All" })}</Text>
              </Pressable>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterContent}>
              {bodyPartFilters.map((filter) => (
                <Pill
                  key={filter.id}
                  label={t(filter.key, { defaultValue: filter.fallback })}
                  selected={selectedBodyPart === filter.id}
                  onPress={() => {
                    HapticService.selection();
                    setSelectedBodyPart(filter.id);
                  }}
                />
              ))}
            </ScrollView>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterContent}>
              {equipmentFilters.map((filter) => (
                <Pill
                  key={filter.id}
                  label={t(filter.key, { defaultValue: filter.fallback })}
                  selected={selectedEquipment === filter.id}
                  onPress={() => {
                    HapticService.selection();
                    setSelectedEquipment(filter.id);
                  }}
                />
              ))}
            </ScrollView>

            <View style={styles.countRow}>
              <Text style={styles.countText}>
                {t("exerciseLibrary.showingExercises", {
                  count: filteredExercises.length,
                  defaultValue: `Showing ${filteredExercises.length} exercises`
                })}
              </Text>
              <Pressable accessibilityRole="button" onPress={() => setSortVisible(true)} style={({ pressed }) => [styles.sortButton, pressed && styles.pressed]}>
                <ArrowUpDown color={libraryColors.primary} size={15} strokeWidth={2.4} />
                <Text style={styles.sortText}>{t("exerciseLibrary.sort", { defaultValue: "Sort" })}: {activeSortLabel}</Text>
              </Pressable>
            </View>
          </View>
        }
        ListEmptyComponent={
          <BlurView intensity={22} tint="light" style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>?</Text>
            <Text style={styles.emptyTitle}>{t("exerciseLibrary.noExercises", { defaultValue: "No exercises found" })}</Text>
            <Text style={styles.emptySubtitle}>{t("exerciseLibrary.tryAdjusting", { defaultValue: "Try adjusting your filters or search term" })}</Text>
          </BlurView>
        }
        ListFooterComponent={<View style={styles.bottomSpacer} />}
      />

      <SortModal
        visible={sortVisible}
        activeSort={sortOption}
        onClose={() => setSortVisible(false)}
        onSelect={(nextSort) => {
          HapticService.selection();
          setSortOption(nextSort);
          setSortVisible(false);
        }}
      />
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
  const categoryLabel = getCategoryLabel(i18n.language, item);
  const categoryColor = getCategoryColor(item);
  const exerciseName = localizeExerciseName(i18n.language, item.id, item.name);

  function handleFavorite(event: GestureResponderEvent) {
    event.stopPropagation();
    onToggleFavorite();
  }

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.exerciseCard, pressed && styles.cardPressed]}>
      <View style={styles.exerciseImageContainer}>
        {imageFailed ? (
          <LinearGradient colors={["rgba(107,56,212,0.18)", "rgba(0,99,135,0.14)"]} style={StyleSheet.absoluteFill} />
        ) : (
          <Image source={{ uri: item.imageUrl }} onError={() => setImageFailed(true)} style={styles.exerciseImage} />
        )}
        <LinearGradient colors={["rgba(255,255,255,0)", "rgba(26,26,46,0.14)"]} style={StyleSheet.absoluteFill} />
        <Pressable accessibilityRole="button" accessibilityLabel={favorite ? "Remove favorite" : "Add favorite"} onPress={handleFavorite} style={({ pressed }) => [styles.favoriteButton, favorite && styles.favoriteButtonActive, pressed && styles.pressed]}>
          <Heart color={favorite ? libraryColors.white : libraryColors.primary} fill={favorite ? libraryColors.white : "transparent"} size={16} strokeWidth={2.5} />
        </Pressable>
      </View>

      <View style={styles.exerciseInfo}>
        <View style={[styles.categoryBadge, { backgroundColor: `${categoryColor}18` }]}>
          <Text numberOfLines={1} style={[styles.categoryBadgeText, { color: categoryColor }]}>{categoryLabel}</Text>
        </View>
        <Text numberOfLines={2} style={styles.exerciseName}>{exerciseName}</Text>
        <Text numberOfLines={1} style={styles.exerciseMeta}>
          {localizeEquipment(i18n.language, item.equipment)} - {localizeDifficulty(i18n.language, item.difficulty)}
        </Text>
      </View>
    </Pressable>
  );
}

function SortModal({
  visible,
  activeSort,
  onClose,
  onSelect
}: {
  visible: boolean;
  activeSort: SortOption;
  onClose: () => void;
  onSelect: (sort: SortOption) => void;
}) {
  const { t } = useTranslation();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <BlurView intensity={26} tint="light" style={styles.sortCard}>
          <View style={styles.sortHeader}>
            <Text style={styles.sortTitle}>{t("exerciseLibrary.sortExercises", { defaultValue: "Sort Exercises" })}</Text>
            <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.sortCloseButton, pressed && styles.pressed]}>
              <X color={libraryColors.textSecondary} size={18} />
            </Pressable>
          </View>

          {sortOptions.map((option) => {
            const selected = activeSort === option.id;
            return (
              <Pressable key={option.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => onSelect(option.id)} style={({ pressed }) => [styles.sortOption, selected && styles.sortOptionActive, pressed && styles.pressed]}>
                <Text style={[styles.sortOptionText, selected && styles.sortOptionTextActive]}>{t(option.key, { defaultValue: option.fallback })}</Text>
                {selected ? <View style={styles.sortOptionDot} /> : null}
              </Pressable>
            );
          })}
        </BlurView>
      </Pressable>
    </Modal>
  );
}

function toLibraryItem(exercise: Exercise, index: number): ExerciseLibraryItem {
  return {
    ...exercise,
    bodyPart: getPrimaryBodyPart(exercise),
    difficulty: getExerciseDifficulty(exercise.id),
    imageUrl: exerciseImages[index % exerciseImages.length],
    sortScore: exercises.length - index
  };
}

function getPrimaryBodyPart(exercise: Exercise): Exclude<BodyPartFilter, "all"> {
  const muscles = exercise.muscle_group.map((muscle) => muscle.toLowerCase());
  if (muscles.some((muscle) => ["chest"].includes(muscle))) return "chest";
  if (muscles.some((muscle) => ["back", "lats"].includes(muscle))) return "back";
  if (muscles.some((muscle) => ["quads", "glutes", "hamstrings", "calves", "legs", "hip_flexors"].includes(muscle))) return "legs";
  if (muscles.some((muscle) => ["biceps", "triceps", "forearms"].includes(muscle))) return "arms";
  if (muscles.includes("shoulders")) return "shoulders";
  return "arms";
}

function normalizeEquipment(equipment: string): EquipmentFilter | "other" {
  const value = equipment.toLowerCase();
  if (value.includes("dumbbell")) return "dumbbells";
  if (value.includes("barbell")) return "barbell";
  if (value.includes("cable")) return "cable";
  if (value.includes("kettlebell")) return "kettlebell";
  if (value.includes("bodyweight") || value.includes("body weight") || value.includes("none")) return "bodyweight";
  return "other";
}

function getExerciseDifficulty(exerciseId: string): WorkoutDifficulty {
  const routine = workoutRoutines.find((candidate) => candidate.exercises.some((entry) => entry.exercise_id === exerciseId));
  return routine?.difficulty ?? "beginner";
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

function difficultyRank(difficulty: WorkoutDifficulty) {
  switch (difficulty) {
    case "beginner":
      return 0;
    case "intermediate":
      return 1;
    case "advanced":
      return 2;
  }
}

function getCategoryLabel(language: string, exercise: ExerciseLibraryItem) {
  const firstMuscle = exercise.muscle_group[0] ?? exercise.bodyPart;
  return localizeMuscle(language, firstMuscle);
}

function getCategoryColor(exercise: ExerciseLibraryItem) {
  const firstMuscle = (exercise.muscle_group[0] ?? "").toLowerCase();
  if (["chest", "core", "obliques"].includes(firstMuscle)) return libraryColors.blue;
  if (["quads", "glutes", "hamstrings", "calves", "hip_flexors"].includes(firstMuscle)) return libraryColors.teal;
  if (["back", "lats", "shoulders"].includes(firstMuscle)) return libraryColors.primary;
  if (["biceps", "triceps", "forearms"].includes(firstMuscle)) return "#7C3AED";
  return libraryColors.primary;
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 0,
    backgroundColor: libraryColors.background
  },
  listContent: {
    paddingBottom: 116
  },
  headerContent: {
    paddingBottom: 18
  },
  header: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 10
  },
  headerButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: libraryColors.strongBorder,
    borderRadius: 999,
    backgroundColor: libraryColors.card
  },
  headerTitle: {
    flex: 1,
    color: libraryColors.primary,
    fontSize: 24,
    fontWeight: "800",
    lineHeight: 30,
    textAlign: "center"
  },
  searchBar: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    overflow: "hidden",
    marginHorizontal: 24,
    marginTop: 10,
    marginBottom: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: libraryColors.border,
    borderRadius: 16,
    backgroundColor: libraryColors.input
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    color: libraryColors.textPrimary,
    fontSize: 15,
    lineHeight: 21,
    padding: 0
  },
  filtersHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    marginBottom: 8
  },
  filtersTitle: {
    color: libraryColors.textSecondary,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: 16,
    textTransform: "uppercase"
  },
  clearButton: {
    paddingHorizontal: 6,
    paddingVertical: 4
  },
  clearText: {
    color: libraryColors.primary,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16
  },
  filterContent: {
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 4,
    marginBottom: 8
  },
  filterPill: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: libraryColors.border,
    borderRadius: 999,
    backgroundColor: libraryColors.input
  },
  filterPillActive: {
    borderColor: libraryColors.primary,
    backgroundColor: libraryColors.primary
  },
  filterPillText: {
    color: libraryColors.textSecondary,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.5,
    lineHeight: 16
  },
  filterPillTextActive: {
    color: libraryColors.white
  },
  countRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 24,
    paddingTop: 4
  },
  countText: {
    flex: 1,
    color: libraryColors.textSecondary,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18
  },
  sortButton: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: libraryColors.strongBorder,
    borderRadius: 999,
    backgroundColor: libraryColors.card
  },
  sortText: {
    color: libraryColors.textSecondary,
    fontSize: 11,
    fontWeight: "800",
    lineHeight: 15
  },
  gridRow: {
    gap: 16,
    paddingHorizontal: 24
  },
  exerciseCard: {
    flex: 1,
    overflow: "hidden",
    marginBottom: 16,
    padding: 10,
    borderWidth: 1,
    borderColor: libraryColors.border,
    borderRadius: 20,
    backgroundColor: libraryColors.card,
    shadowColor: "rgba(26,26,46,0.18)",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 3
  },
  cardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }]
  },
  exerciseImageContainer: {
    position: "relative",
    aspectRatio: 1.05,
    overflow: "hidden",
    borderRadius: 16,
    backgroundColor: "rgba(26,26,46,0.04)"
  },
  exerciseImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover"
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
    borderColor: libraryColors.border,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.84)"
  },
  favoriteButtonActive: {
    borderColor: libraryColors.primary,
    backgroundColor: libraryColors.primary
  },
  exerciseInfo: {
    minHeight: 84,
    gap: 6,
    paddingTop: 10,
    paddingHorizontal: 2
  },
  categoryBadge: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999
  },
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.6,
    lineHeight: 13,
    textTransform: "uppercase"
  },
  exerciseName: {
    minHeight: 36,
    color: libraryColors.textPrimary,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 18
  },
  exerciseMeta: {
    color: libraryColors.textMuted,
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 15,
    textTransform: "capitalize"
  },
  emptyContainer: {
    alignItems: "center",
    gap: 8,
    overflow: "hidden",
    marginHorizontal: 24,
    marginTop: 16,
    padding: 28,
    borderWidth: 1,
    borderColor: libraryColors.border,
    borderRadius: 24,
    backgroundColor: libraryColors.card
  },
  emptyIcon: {
    color: libraryColors.primary,
    fontSize: 26,
    fontWeight: "900",
    lineHeight: 32
  },
  emptyTitle: {
    color: libraryColors.textPrimary,
    fontSize: 18,
    fontWeight: "800",
    lineHeight: 24
  },
  emptySubtitle: {
    color: libraryColors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center"
  },
  modalBackdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "rgba(26,26,46,0.2)"
  },
  sortCard: {
    width: "100%",
    maxWidth: 420,
    overflow: "hidden",
    padding: 18,
    borderWidth: 1,
    borderColor: libraryColors.border,
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.88)"
  },
  sortHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12
  },
  sortTitle: {
    color: libraryColors.textPrimary,
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 24
  },
  sortCloseButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: "rgba(26,26,46,0.05)"
  },
  sortOption: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    borderRadius: 16
  },
  sortOptionActive: {
    backgroundColor: libraryColors.primarySoft
  },
  sortOptionText: {
    color: libraryColors.textSecondary,
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 20
  },
  sortOptionTextActive: {
    color: libraryColors.primary
  },
  sortOptionDot: {
    width: 9,
    height: 9,
    borderRadius: 999,
    backgroundColor: libraryColors.primary
  },
  bottomSpacer: {
    height: 30
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.985 }]
  }
});
