import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Camera, Dumbbell, Search, SlidersHorizontal, Sparkles } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";

import { AppScreen, Card, IconButton, SectionHeader } from "../components";
import { CategoryFilters, WorkoutCard, WorkoutOfTheDay, type WorkoutFilter } from "../components/workouts";
import { useAuth } from "../data/auth";
import { useProfile } from "../data/profile";
import type { RootStackParamList } from "../navigation";
import {
  getRecommendedWorkout,
  getTodayWorkouts,
  getWorkoutDetails,
  getWorkoutHistory,
  getWorkoutsByGoal,
  workoutRoutines,
  type WorkoutDetails,
  type WorkoutLog
} from "../services/WorkoutService";
import { HapticService } from "../services/HapticService";
import { useFitAITheme } from "../theme/ThemeProvider";

export function MoveScreen() {
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { theme } = useFitAITheme();
  const { user, isConfigured } = useAuth();
  const { profile } = useProfile();
  const scrollY = useSharedValue(0);
  const [selectedFilter, setSelectedFilter] = useState<WorkoutFilter>("all");
  const [searchText, setSearchText] = useState("");
  const [favorites, setFavorites] = useState<Set<string>>(() => new Set());
  const [history, setHistory] = useState<WorkoutLog[]>([]);
  const [todayLogs, setTodayLogs] = useState<WorkoutLog[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const recommendedRoutine = useMemo(() => getRecommendedWorkout(profile.fitnessGoal ?? profile.goal), [profile.fitnessGoal, profile.goal]);
  const workoutOfTheDay = useMemo(() => getWorkoutDetails(recommendedRoutine.id) ?? getWorkoutDetails(workoutRoutines[0].id), [recommendedRoutine.id]);

  const workouts = useMemo(() => {
    const baseRoutines = selectedFilter === "quick"
      ? workoutRoutines.filter((routine) => routine.duration <= 30)
      : getWorkoutsByGoal(selectedFilter);
    const query = searchText.trim().toLowerCase();

    return baseRoutines
      .map((routine) => getWorkoutDetails(routine.id))
      .filter((workout): workout is WorkoutDetails => Boolean(workout))
      .filter((workout) => {
        if (!query) {
          return true;
        }

        const searchable = [
          workout.name,
          workout.goal,
          workout.difficulty,
          ...workout.exercises.map((entry) => entry.exercise.name),
          ...workout.exercises.flatMap((entry) => entry.exercise.muscle_group),
          ...workout.exercises.map((entry) => entry.exercise.equipment)
        ].join(" ").toLowerCase();

        return searchable.includes(query);
      });
  }, [searchText, selectedFilter]);

  const completedToday = useMemo(() => new Set(todayLogs.map((log) => log.routineName.toLowerCase())), [todayLogs]);
  const weekMinutes = history.slice(0, 7).reduce((total, workout) => total + (workout.durationMinutes ?? 0), 0);

  const refreshHistory = useCallback(async () => {
    if (!user || !isConfigured) {
      setHistory([]);
      setTodayLogs([]);
      return;
    }

    setLoadingHistory(true);
    setError(undefined);

    try {
      const [nextHistory, nextToday] = await Promise.all([
        getWorkoutHistory(user.id, 20),
        getTodayWorkouts(user.id)
      ]);
      setHistory(nextHistory);
      setTodayLogs(nextToday);
    } catch (historyError) {
      setError(historyError instanceof Error ? historyError.message : "Could not load workout history.");
    } finally {
      setLoadingHistory(false);
    }
  }, [isConfigured, user]);

  useFocusEffect(
    useCallback(() => {
      void refreshHistory();
    }, [refreshHistory])
  );

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    }
  });

  function openRoutine(workout: WorkoutDetails) {
    rootNavigation.navigate("WorkoutDetail", { routineId: workout.id });
  }

  function startRoutine(workout: WorkoutDetails) {
    rootNavigation.navigate("ActiveWorkout", { routineId: workout.id });
  }

  function toggleFavorite(workoutId: string) {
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
      <Animated.ScrollView
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.header}>
          <View>
            <Text style={[styles.headerEyebrow, { color: theme.colors.onSurfaceVariant }]}>FitAI training</Text>
            <Text style={[styles.headerTitle, { color: theme.colors.onSurface }]}>Move</Text>
          </View>
          <View style={styles.headerActions}>
            <IconButton icon={Search} label="Search workouts" color={theme.colors.primary} onPress={() => HapticService.selection()} />
          </View>
        </View>

        {workoutOfTheDay ? (
          <WorkoutOfTheDay
            workout={workoutOfTheDay}
            scrollY={scrollY}
            onView={() => openRoutine(workoutOfTheDay)}
            onStart={() => startRoutine(workoutOfTheDay)}
          />
        ) : null}

        <LinearGradient colors={["rgba(108,60,225,0.28)", "rgba(71,214,255,0.10)"]} style={styles.coachCard}>
          <View style={[styles.coachIcon, { backgroundColor: theme.glass.backgroundColor, borderColor: theme.glass.borderColor }]}>
            <Sparkles color={theme.colors.primary} size={20} />
          </View>
          <View style={styles.coachCopy}>
            <Text style={[styles.coachTitle, { color: theme.colors.onSurface }]}>Personalized plan</Text>
            <Text style={[styles.coachText, { color: theme.colors.onSurfaceVariant }]}>
              Your next recommended session is tuned to {profile.fitnessGoal?.replace(/_/g, " ") ?? profile.goal?.replace(/_/g, " ") ?? "your goal"}.
            </Text>
          </View>
        </LinearGradient>

        <Card style={styles.searchCard}>
          <View style={styles.searchBar}>
            <Search color={theme.colors.onSurfaceVariant} size={19} />
            <TextInput
              placeholder="Search workouts, muscles, equipment"
              placeholderTextColor={theme.colors.onSurfaceVariant}
              value={searchText}
              onChangeText={setSearchText}
              style={[styles.searchInput, { color: theme.colors.onSurface }]}
            />
            <Pressable accessibilityRole="button" onPress={() => HapticService.selection()} style={styles.cameraButton}>
              <Camera color={theme.colors.primary} size={20} />
            </Pressable>
          </View>
        </Card>

        <View style={styles.section}>
          <View style={styles.filterHeading}>
            <SlidersHorizontal color={theme.colors.primary} size={20} />
            <SectionHeader title="Categories" actionLabel={`${workouts.length} shown`} />
          </View>
          <CategoryFilters selected={selectedFilter} onSelect={setSelectedFilter} />
        </View>

        <View style={styles.statsRail}>
          <MiniStat label="This Week" value={`${history.length}`} detail="sessions" />
          <MiniStat label="Minutes" value={`${weekMinutes}`} detail="trained" />
          <MiniStat label="Favorites" value={`${favorites.size}`} detail="saved" />
        </View>

        {error ? (
          <Card style={[styles.noticeCard, { backgroundColor: theme.colors.errorContainer }]}>
            <Text style={[styles.noticeText, { color: theme.colors.onErrorContainer }]}>{error}</Text>
          </Card>
        ) : null}

        <View style={styles.section}>
          <SectionHeader title="Workout Library" actionLabel={loadingHistory ? "Syncing" : "Premium"} />
          {loadingHistory && !workouts.length ? <ActivityIndicator color={theme.colors.primary} /> : null}
          {workouts.map((workout, index) => (
            <WorkoutCard
              key={workout.id}
              workout={workout}
              index={index}
              favorite={favorites.has(workout.id)}
              completedToday={completedToday.has(workout.name.toLowerCase())}
              onToggleFavorite={() => toggleFavorite(workout.id)}
              onView={() => openRoutine(workout)}
              onStart={() => startRoutine(workout)}
            />
          ))}
          {!workouts.length ? (
            <Card style={styles.noticeCard}>
              <Text style={[styles.noticeText, { color: theme.colors.onSurfaceVariant }]}>No workouts match that search yet.</Text>
            </Card>
          ) : null}
        </View>
      </Animated.ScrollView>
    </AppScreen>
  );
}

function MiniStat({ label, value, detail }: { label: string; value: string; detail: string }) {
  const { theme } = useFitAITheme();

  return (
    <Card style={styles.miniStat}>
      <Text style={[styles.miniStatLabel, { color: theme.colors.onSurfaceVariant }]}>{label}</Text>
      <Text style={[styles.miniStatValue, { color: theme.colors.onSurface }]}>{value}</Text>
      <Text style={[styles.miniStatDetail, { color: theme.colors.primary }]}>{detail}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 0
  },
  scrollContent: {
    gap: 18,
    paddingHorizontal: 20,
    paddingBottom: 132
  },
  header: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16
  },
  headerEyebrow: {
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16,
    textTransform: "uppercase"
  },
  headerTitle: {
    fontSize: 36,
    fontWeight: "900",
    lineHeight: 42
  },
  headerActions: {
    flexDirection: "row",
    gap: 10
  },
  searchCard: {
    padding: 12
  },
  searchBar: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    lineHeight: 22
  },
  cameraButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.08)"
  },
  coachCard: {
    minHeight: 92,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 24
  },
  coachIcon: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 999
  },
  coachCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4
  },
  coachTitle: {
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 21
  },
  coachText: {
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
    textTransform: "capitalize"
  },
  section: {
    gap: 14
  },
  filterHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  statsRail: {
    flexDirection: "row",
    gap: 10
  },
  miniStat: {
    flex: 1,
    gap: 2,
    padding: 14
  },
  miniStatLabel: {
    fontSize: 11,
    fontWeight: "900",
    lineHeight: 14,
    textTransform: "uppercase"
  },
  miniStatValue: {
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 30
  },
  miniStatDetail: {
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 16,
    textTransform: "uppercase"
  },
  noticeCard: {
    gap: 8
  },
  noticeText: {
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
    textAlign: "center"
  }
});
