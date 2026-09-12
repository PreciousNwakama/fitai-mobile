import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useRef, useState } from "react";
import { useAuth } from "../../../data/auth";
import { exerciseService, type DatasetExercise, type DatasetWorkoutType } from "../../../services/ExerciseService";
import { getDailySummary } from "../../../services/DailySummaryService";
import { getTodayWorkouts } from "../../../services/WorkoutService";
import { AppState } from "react-native";
import { supabase } from "../../../lib/supabase";
import { useProfile } from "../../../data/profile";
import { activityTotals } from "../activityTotals";
import { nextRecommendation, recommendationCandidates } from "../recommendExercise";

export type MoveExercise = {
  id: string; name: string; level: "Beginner" | "Intermediate" | "Advanced";
  type: string; equipment: string; workoutType: DatasetWorkoutType; image?: string;
};
export type MoveData = {
  stats: { calories: number | null; activeMinutes: number | null; exercises: number };
  workout?: MoveExercise;
  categories: string[]; exercises: MoveExercise[]; exerciseCatalogCount: number;
};

function mapExercise(exercise: DatasetExercise): MoveExercise {
  return {
    id: exercise.id, name: exercise.name,
    level: exercise.difficulty === "advanced" ? "Advanced" : exercise.difficulty === "intermediate" ? "Intermediate" : "Beginner",
    type: exercise.category || exercise.bodyPart || "Full Body",
    equipment: exercise.equipment || "Bodyweight", workoutType: exercise.workoutType,
    image: exercise.gifUrl || exercise.imageUrl || undefined
  };
}

export function useMoveData() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const [data, setData] = useState<MoveData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const request = useRef(0);
  const hasLoadedData = useRef(false);
  const previousRecommendation = useRef<string | undefined>(undefined);

  const refresh = useCallback(async () => {
    const current = ++request.current;
    setLoading(!hasLoadedData.current);
    setError(undefined);
    try {
      const [catalogResult, summaryResult, workoutsResult] = await Promise.allSettled([
        exerciseService.getAllExercises(),
        user?.id ? getDailySummary(user.id) : Promise.resolve(undefined),
        user?.id ? getTodayWorkouts(user.id) : Promise.resolve([])
      ]);
      if (current !== request.current) return;
      if (catalogResult.status === "rejected") throw catalogResult.reason;
      const catalog = catalogResult.value;
      const summary = summaryResult.status === "fulfilled" ? summaryResult.value : undefined;
      const workouts = workoutsResult.status === "fulfilled" ? workoutsResult.value : undefined;
      if (summaryResult.status === "rejected" || workoutsResult.status === "rejected") setError("Your exercise library is ready. Activity totals could not be fully refreshed; pull down to retry.");
      const exercises = catalog.map(mapExercise);
      const recommendation = nextRecommendation(recommendationCandidates(catalog, profile), previousRecommendation.current);
      previousRecommendation.current = recommendation?.id;
      setData({
        stats: {
          calories: summaryResult.status === "rejected" || !workouts ? null : activityTotals(workouts, summary, profile.weightKg).calories,
          activeMinutes: workouts ? activityTotals(workouts, summary, profile.weightKg).activeMinutes : null,
          exercises: exercises.length
        },
        workout: recommendation ? mapExercise(recommendation) : undefined,
        categories: ["All", "Home", "Gym", "Studio"], exercises,
        exerciseCatalogCount: exercises.length
      });
      hasLoadedData.current = true;
    } catch (loadError) {
      if (current === request.current) setError(loadError instanceof Error ? loadError.message : "Could not load your movement data.");
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, [user?.id, profile.weightKg, profile.fitnessGoal, profile.personalization?.primaryGoal, profile.personalization?.experienceLevel, profile.personalization?.preferredWorkoutType]);

  useFocusEffect(useCallback(() => {
    void refresh();
    let active = true;
    let refreshingStats = false;
    const refreshStats = async () => {
      if (!user?.id || refreshingStats || AppState.currentState !== "active") return;
      refreshingStats = true;
      try {
        const [summary, workouts] = await Promise.all([getDailySummary(user.id), getTodayWorkouts(user.id)]);
        if (active) setData((current) => current ? { ...current, stats: {
          ...current.stats,
          ...activityTotals(workouts, summary, profile.weightKg)
        } } : current);
      } catch { /* Preserve the last known values until the next refresh. */ }
      finally { refreshingStats = false; }
    };
    const channel = user?.id && supabase ? supabase.channel(`move-activity-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "daily_summaries", filter: `user_id=eq.${user.id}` }, () => void refreshStats())
      .on("postgres_changes", { event: "*", schema: "public", table: "workout_logs", filter: `user_id=eq.${user.id}` }, () => void refreshStats())
      .subscribe() : undefined;
    const timer = setInterval(() => void refreshStats(), 15000);
    const appState = AppState.addEventListener("change", (state) => { if (state === "active") void refreshStats(); });
    return () => { active = false; request.current += 1; clearInterval(timer); appState.remove(); if (channel) void supabase?.removeChannel(channel); };
  }, [refresh]));
  return { data, loading, error, refresh };
}
