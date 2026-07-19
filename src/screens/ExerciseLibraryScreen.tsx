import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Bell, ChevronLeft, Dumbbell, Heart, Search, SlidersHorizontal, X } from "lucide-react-native";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type ListRenderItemInfo } from "react-native";
import { useTranslation } from "react-i18next";

import { AppScreen } from "../components";
import { useAuth } from "../data/auth";
import type { RootStackParamList } from "../navigation";
import { exerciseService, type DatasetExercise } from "../services/ExerciseService";
import { HapticService } from "../services/HapticService";
import { SoundService } from "../services/SoundService";

const fallbackImageUrl = "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=80";

const libraryColors = {
  background: "#F0F4F8",
  card: "#FFFFFF",
  media: "#E8EDF5",
  primary: "#0A1E3D",
  primaryLight: "#1A365D",
  accent: "#3B82F6",
  purple: "#8B5CF6",
  success: "#10B981",
  warning: "#F59E0B",
  danger: "#EF4444",
  muted: "#64748B",
  border: "rgba(10,30,61,0.06)"
};

type BodyFilter = "all" | "chest" | "back" | "upper legs" | "lower legs" | "upper arms" | "shoulders" | "waist" | "cardio";
type EquipmentFilter = "all" | "body weight" | "dumbbell" | "barbell" | "cable" | "kettlebell";

const bodyFilters: Array<{ id: BodyFilter; labelKey: string; fallback: string }> = [
  { id: "all", labelKey: "exerciseLibrary.allMuscles", fallback: "All" },
  { id: "chest", labelKey: "exerciseLibrary.chest", fallback: "Chest" },
  { id: "back", labelKey: "exerciseLibrary.back", fallback: "Back" },
  { id: "upper legs", labelKey: "exerciseLibrary.legs", fallback: "Legs" },
  { id: "upper arms", labelKey: "exerciseLibrary.arms", fallback: "Arms" },
  { id: "shoulders", labelKey: "exerciseLibrary.shoulders", fallback: "Shoulders" },
  { id: "waist", labelKey: "exerciseLibrary.core", fallback: "Core" },
  { id: "cardio", labelKey: "exerciseLibrary.cardio", fallback: "Cardio" }
];

const equipmentFilters: Array<{ id: EquipmentFilter; labelKey: string; fallback: string }> = [
  { id: "all", labelKey: "common.all", fallback: "All" },
  { id: "body weight", labelKey: "exerciseLibrary.bodyweight", fallback: "Bodyweight" },
  { id: "dumbbell", labelKey: "exerciseLibrary.dumbbells", fallback: "Dumbbell" },
  { id: "barbell", labelKey: "exerciseLibrary.barbell", fallback: "Barbell" },
  { id: "cable", labelKey: "exerciseLibrary.cables", fallback: "Cable" },
  { id: "kettlebell", labelKey: "exerciseLibrary.kettlebell", fallback: "Kettlebell" }
];

export function ExerciseLibraryScreen() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBodyPart, setSelectedBodyPart] = useState<BodyFilter>("all");
  const [selectedEquipment, setSelectedEquipment] = useState<EquipmentFilter>("all");
  const [exercises, setExercises] = useState<DatasetExercise[]>([]);
  const [favorites, setFavorites] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<string | undefined>();

  const filteredExercises = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return exercises.filter((exercise) => {
      const text = [
        exercise.name,
        exercise.bodyPart,
        exercise.category,
        exercise.equipment,
        exercise.target,
        exercise.muscleGroup,
        ...exercise.secondaryMuscles
      ].filter(Boolean).join(" ").toLowerCase();

      return (
        (!query || text.includes(query)) &&
        matchesBodyFilter(exercise, selectedBodyPart) &&
        matchesEquipmentFilter(exercise, selectedEquipment)
      );
    });
  }, [exercises, searchQuery, selectedBodyPart, selectedEquipment]);

  const countLabel = formatExerciseCount(filteredExercises.length);
  const filtersActive = selectedBodyPart !== "all" || selectedEquipment !== "all" || Boolean(searchQuery.trim());

  const loadExercises = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError(undefined);
    try {
      const data = await exerciseService.getAllExercises(1324);
      setExercises(data);

      if (user) {
        const favoriteIds = await exerciseService.getFavorites(user.id);
        setFavorites(new Set(favoriteIds));
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t("common.error", { defaultValue: "Something went wrong." }));
      setExercises([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t, user]);

  useEffect(() => {
    void loadExercises(false);
  }, [loadExercises]);

  const clearSearch = useCallback(() => {
    HapticService.selection();
    setSearchQuery("");
  }, []);

  const clearFilters = useCallback(() => {
    HapticService.selection();
    setSearchQuery("");
    setSelectedBodyPart("all");
    setSelectedEquipment("all");
  }, []);

  const onRefresh = useCallback(() => {
    void loadExercises(true);
  }, [loadExercises]);

  const goBack = useCallback(() => {
    HapticService.selection();
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }

    navigation.navigate("Main", { screen: "Move" });
  }, [navigation]);

  const openExercise = useCallback((exercise: DatasetExercise) => {
    HapticService.impactLight();
    SoundService.play("tap");
    navigation.navigate("ExerciseDetail", { exerciseId: exercise.id });
  }, [navigation]);

  const toggleFavorite = useCallback(async (exerciseId: string) => {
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

    if (!user) {
      return;
    }

    try {
      const marks = await exerciseService.toggleFavorite(user.id, exerciseId);
      setFavorites((current) => {
        const next = new Set(current);
        if (marks.favorited) {
          next.add(exerciseId);
        } else {
          next.delete(exerciseId);
        }
        return next;
      });
    } catch {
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
  }, [user]);

  function renderExercise({ item }: ListRenderItemInfo<DatasetExercise>) {
    return (
      <ExerciseCard
        exercise={item}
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
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={libraryColors.accent} />}
        ListHeaderComponent={(
          <View style={styles.headerContent}>
            <BlurView intensity={24} tint="light" style={styles.topBar}>
              <Pressable accessibilityRole="button" onPress={goBack} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
                <ChevronLeft color={libraryColors.muted} size={23} />
              </Pressable>
              <Text numberOfLines={1} style={styles.headerTitle}>{t("exerciseLibrary.title", { defaultValue: "Exercise Library" })}</Text>
              <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Notifications")} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
                <Bell color={libraryColors.muted} size={20} />
              </Pressable>
            </BlurView>

            <View style={styles.searchBar}>
              <Search color={libraryColors.muted} size={21} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={t("exerciseLibrary.search", { defaultValue: "Search exercises..." })}
                placeholderTextColor={libraryColors.muted}
                style={styles.searchInput}
                returnKeyType="search"
              />
              <Pressable accessibilityRole="button" onPress={searchQuery ? clearSearch : clearFilters} style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}>
                {searchQuery ? <X color={libraryColors.muted} size={18} /> : <SlidersHorizontal color={filtersActive ? libraryColors.accent : libraryColors.muted} size={19} />}
              </Pressable>
            </View>

            <FilterSection
              title={t("exerciseLibrary.bodyPart", { defaultValue: "Body Part" })}
              action={filtersActive ? t("common.clearAll", { defaultValue: "Clear All" }) : undefined}
              onAction={clearFilters}
            >
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterContent}>
                {bodyFilters.map((filter) => (
                  <FilterPill
                    key={filter.id}
                    label={t(filter.labelKey, { defaultValue: filter.fallback })}
                    selected={selectedBodyPart === filter.id}
                    onPress={() => {
                      HapticService.selection();
                      setSelectedBodyPart(filter.id);
                    }}
                  />
                ))}
              </ScrollView>
            </FilterSection>

            <FilterSection title={t("exerciseLibrary.equipment", { defaultValue: "Equipment" })}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterContent}>
                {equipmentFilters.map((filter) => (
                  <FilterPill
                    key={filter.id}
                    label={t(filter.labelKey, { defaultValue: filter.fallback })}
                    selected={selectedEquipment === filter.id}
                    onPress={() => {
                      HapticService.selection();
                      setSelectedEquipment(filter.id);
                    }}
                  />
                ))}
              </ScrollView>
            </FilterSection>

            <View style={styles.resultsHeader}>
              <Text style={styles.resultsText}>
                {t("exerciseLibrary.showingCount", { count: countLabel, defaultValue: "Showing {{count}} exercises" })}
              </Text>
              <View style={styles.sortPill}>
                <SlidersHorizontal color={libraryColors.accent} size={15} />
                <Text style={styles.sortText}>{t("exerciseLibrary.sortPopular", { defaultValue: "Sort: Popular" })}</Text>
              </View>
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
          <View style={styles.emptyContainer}>
            {loading ? (
              <>
                <ActivityIndicator color={libraryColors.accent} />
                <Text style={styles.emptyTitle}>{t("move.loadingExercises", { defaultValue: "Loading exercises..." })}</Text>
              </>
            ) : (
              <>
                <Dumbbell color={libraryColors.accent} size={28} />
                <Text style={styles.emptyTitle}>{t("exerciseLibrary.noExercises", { defaultValue: "No exercises found" })}</Text>
                <Text style={styles.emptySubtitle}>{t("exerciseLibrary.tryAdjusting", { defaultValue: "Try adjusting your filters or search term" })}</Text>
              </>
            )}
          </View>
        )}
        ListFooterComponent={<View style={styles.bottomSpacer} />}
      />
    </AppScreen>
  );
}

function FilterSection({ title, action, onAction, children }: { title: string; action?: string; onAction?: () => void; children: ReactNode }) {
  return (
    <View style={styles.filtersSection}>
      <View style={styles.filterHeader}>
        <Text style={styles.filterHeaderLabel}>{title}</Text>
        {action ? (
          <Pressable accessibilityRole="button" onPress={onAction} style={({ pressed }) => [pressed && styles.pressed]}>
            <Text style={styles.filterHeaderAction}>{action}</Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function FilterPill({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={({ pressed }) => [styles.filterPill, selected && styles.filterPillActive, pressed && styles.pressed]}>
      <Text style={[styles.filterPillText, selected && styles.filterPillTextActive]}>{label}</Text>
    </Pressable>
  );
}

function ExerciseCard({ exercise, favorite, onPress, onToggleFavorite }: { exercise: DatasetExercise; favorite: boolean; onPress: () => void; onToggleFavorite: () => void }) {
  const mediaUrl = exercise.gifUrl || exercise.imageUrl || fallbackImageUrl;
  const bodyPart = getBodyLabel(exercise);
  const equipment = formatLabel(exercise.equipment || "Bodyweight");
  const badgeTone = getBodyTone(bodyPart);
  const sets = exercise.difficulty === "advanced" ? 4 : 3;
  const reps = exercise.difficulty === "beginner" ? 12 : 15;

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.exerciseCard, pressed && styles.cardPressed]}>
      <View style={styles.exerciseImageWrap}>
        <Image source={{ uri: mediaUrl }} style={styles.exerciseImage} />
        <LinearGradient colors={["rgba(255,255,255,0)", "rgba(10,30,61,0.22)"]} style={StyleSheet.absoluteFill} />
        <Pressable accessibilityRole="button" onPress={onToggleFavorite} style={({ pressed }) => [styles.favoriteButton, pressed && styles.pressed]}>
          <Heart color={favorite ? libraryColors.danger : libraryColors.muted} fill={favorite ? libraryColors.danger : "transparent"} size={17} />
        </Pressable>
        <View style={[styles.bodyBadge, { backgroundColor: badgeTone.background }]}>
          <Text style={[styles.bodyBadgeText, { color: badgeTone.text }]}>{formatLabel(bodyPart)}</Text>
        </View>
      </View>
      <View style={styles.exerciseInfo}>
        <Text numberOfLines={1} style={styles.exerciseName}>{exercise.name}</Text>
        <View style={styles.exerciseMetaRow}>
          <Text numberOfLines={1} style={styles.exerciseMeta}>🏋 {equipment}</Text>
          <Text style={styles.exerciseMeta}>⏱ {sets}x{reps}</Text>
        </View>
      </View>
    </Pressable>
  );
}

function matchesBodyFilter(exercise: DatasetExercise, filter: BodyFilter) {
  if (filter === "all") {
    return true;
  }

  const text = [
    exercise.bodyPart,
    exercise.category,
    exercise.target,
    exercise.muscleGroup,
    ...exercise.secondaryMuscles
  ].filter(Boolean).join(" ").toLowerCase();

  if (filter === "waist") {
    return /waist|abs|core|oblique/.test(text);
  }

  if (filter === "upper legs") {
    return /upper legs|lower legs|quad|glute|hamstring|calf|leg/.test(text);
  }

  if (filter === "upper arms") {
    return /upper arms|forearm|bicep|tricep|arm/.test(text);
  }

  return text.includes(filter);
}

function matchesEquipmentFilter(exercise: DatasetExercise, filter: EquipmentFilter) {
  if (filter === "all") {
    return true;
  }

  const equipment = String(exercise.equipment ?? "").toLowerCase();
  if (filter === "body weight") {
    return /body weight|bodyweight|none/.test(equipment);
  }

  return equipment.includes(filter);
}

function getBodyLabel(exercise: DatasetExercise) {
  const text = [exercise.bodyPart, exercise.target, exercise.muscleGroup, exercise.category].filter(Boolean).join(" ").toLowerCase();
  if (/chest/.test(text)) return "chest";
  if (/back|lat/.test(text)) return "back";
  if (/shoulder|delt/.test(text)) return "shoulders";
  if (/upper arm|forearm|bicep|tricep|arm/.test(text)) return "arms";
  if (/upper legs|lower legs|quad|glute|hamstring|calf|leg/.test(text)) return "legs";
  if (/cardio/.test(text)) return "cardio";
  return "core";
}

function getBodyTone(body: string) {
  if (body === "back") return { text: libraryColors.success, background: "rgba(16,185,129,0.12)" };
  if (body === "legs") return { text: libraryColors.warning, background: "rgba(245,158,11,0.13)" };
  if (body === "core") return { text: libraryColors.danger, background: "rgba(239,68,68,0.12)" };
  if (body === "arms") return { text: libraryColors.purple, background: "rgba(139,92,246,0.12)" };
  if (body === "shoulders") return { text: "#EC4899", background: "rgba(236,72,153,0.12)" };
  if (body === "cardio") return { text: libraryColors.primaryLight, background: "rgba(10,30,61,0.1)" };
  return { text: libraryColors.accent, background: "rgba(59,130,246,0.12)" };
}

function formatExerciseCount(count: number) {
  return count >= 1000 ? "1000+" : String(count);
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
  container: {
    flex: 1,
    paddingHorizontal: 0,
    backgroundColor: libraryColors.background
  },
  listContent: {
    width: "100%",
    maxWidth: 428,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingBottom: 110
  },
  headerContent: {
    paddingTop: 10,
    paddingBottom: 8
  },
  topBar: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    overflow: "hidden",
    marginHorizontal: -20,
    marginBottom: 20,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(10,30,61,0.04)",
    backgroundColor: "rgba(255,255,255,0.86)"
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  headerTitle: {
    flex: 1,
    color: libraryColors.primary,
    fontSize: 19,
    fontWeight: "800",
    lineHeight: 25,
    textAlign: "center"
  },
  searchBar: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: libraryColors.border,
    borderRadius: 16,
    backgroundColor: libraryColors.card,
    shadowColor: libraryColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 5
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    color: libraryColors.primary,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 20,
    padding: 0
  },
  clearButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: "rgba(59,130,246,0.08)"
  },
  filtersSection: {
    marginBottom: 16
  },
  filterHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10
  },
  filterHeaderLabel: {
    color: libraryColors.muted,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.4,
    lineHeight: 16,
    textTransform: "uppercase"
  },
  filterHeaderAction: {
    color: libraryColors.accent,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16
  },
  filterContent: {
    gap: 8,
    paddingBottom: 8
  },
  filterPill: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 17,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "rgba(10,30,61,0.04)",
    borderRadius: 999,
    backgroundColor: libraryColors.card,
    shadowColor: libraryColors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 18,
    elevation: 3
  },
  filterPillActive: {
    borderColor: libraryColors.primary,
    backgroundColor: libraryColors.primary,
    shadowOpacity: 0.18
  },
  filterPillText: {
    color: libraryColors.muted,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16
  },
  filterPillTextActive: {
    color: "#FFFFFF"
  },
  resultsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 2,
    marginBottom: 16
  },
  resultsText: {
    flex: 1,
    color: libraryColors.muted,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20
  },
  sortPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4
  },
  sortText: {
    color: libraryColors.muted,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16
  },
  gridRow: {
    gap: 14
  },
  exerciseCard: {
    flex: 1,
    overflow: "hidden",
    marginBottom: 14,
    borderWidth: 1,
    borderColor: libraryColors.border,
    borderRadius: 17,
    backgroundColor: libraryColors.card,
    shadowColor: libraryColors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 30,
    elevation: 5
  },
  exerciseImageWrap: {
    position: "relative",
    aspectRatio: 1.45,
    overflow: "hidden",
    backgroundColor: libraryColors.media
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
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.88)"
  },
  bodyBadge: {
    position: "absolute",
    bottom: 10,
    left: 10,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.9)"
  },
  bodyBadgeText: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.45,
    lineHeight: 13,
    textTransform: "uppercase"
  },
  exerciseInfo: {
    gap: 5,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 14
  },
  exerciseName: {
    color: libraryColors.primary,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 18
  },
  exerciseMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9
  },
  exerciseMeta: {
    color: libraryColors.muted,
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 15
  },
  emptyContainer: {
    minHeight: 240,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 28
  },
  emptyTitle: {
    color: libraryColors.primary,
    fontSize: 17,
    fontWeight: "800",
    lineHeight: 23,
    textAlign: "center"
  },
  emptySubtitle: {
    color: libraryColors.muted,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    textAlign: "center"
  },
  errorCard: {
    gap: 5,
    marginBottom: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(239,68,68,0.18)",
    borderRadius: 16,
    backgroundColor: "rgba(239,68,68,0.08)"
  },
  errorTitle: {
    color: libraryColors.danger,
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 19
  },
  errorText: {
    color: libraryColors.muted,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 17
  },
  bottomSpacer: {
    height: 28
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.985 }]
  },
  cardPressed: {
    opacity: 0.88,
    transform: [{ translateY: -2 }, { scale: 1.01 }]
  }
});
