import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useRef, useState } from "react";
import { useAuth } from "../../../data/auth";
import { exerciseService, type DatasetExercise, type DatasetWorkoutType } from "../../../services/ExerciseService";
import { getDailySummary } from "../../../services/DailySummaryService";
import { getTodayWorkouts } from "../../../services/WorkoutService";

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
  const [data, setData] = useState<MoveData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const request = useRef(0);

  const refresh = useCallback(async () => {
    const current = ++request.current;
    setLoading(true);
    setError(undefined);
    try {
      const [catalogResult, summaryResult, workoutsResult] = await Promise.allSettled([
        exerciseService.getAllExercises(10000),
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
      const day = Math.floor(Date.now() / 86400000);
      setData({
        stats: {
          calories: summaryResult.status === "rejected" ? null : Number(summary?.caloriesBurned ?? 0),
          activeMinutes: summary?.workoutMinutes ?? (workouts ? workouts.reduce((sum, log) => sum + Number(log.durationMinutes ?? 0), 0) : null),
          exercises: exercises.length
        },
        workout: exercises.length ? exercises[day % exercises.length] : undefined,
        categories: ["All", "Home", "Gym", "Studio"], exercises,
        exerciseCatalogCount: exercises.length
      });
    } catch (loadError) {
      if (current === request.current) setError(loadError instanceof Error ? loadError.message : "Could not load your movement data.");
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, [user?.id]);

  useFocusEffect(useCallback(() => {
    void refresh();
    return () => { request.current += 1; };
  }, [refresh]));
  return { data, loading, error, refresh };
}
