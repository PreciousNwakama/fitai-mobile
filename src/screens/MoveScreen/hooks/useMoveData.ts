import { useAuth } from "../../../data/auth";
import { exerciseService, EXERCISE_CATALOG_FALLBACK_COUNT, type DatasetExercise } from "../../../services/ExerciseService";
import { getDailySummary } from "../../../services/DailySummaryService";
import { getTodayWorkouts } from "../../../services/WorkoutService";
import { getTodaySteps } from "../../../services/HealthService";
import { useCallback, useEffect, useState } from "react";

export type MoveExercise = { id: string; name: string; level: "Beginner" | "Intermediate" | "Advanced"; type: string; equipment: string; duration: string; calories: number; image: string };
export type MoveData = { stats: { calories: number; activeMinutes: number; exercises: number }; workout: { title: string; duration: string; level: string; exercises: number; image: string }; categories: string[]; exercises: MoveExercise[]; exerciseCatalogCount: number };

const fallbackImage = "https://images.unsplash.com/photo-1518611012118-696072aa579a?w=1100&q=85";

function mapExercise(exercise: DatasetExercise): MoveExercise {
  return {
    id: exercise.id,
    name: exercise.name,
    level: exercise.difficulty === "advanced" ? "Advanced" : exercise.difficulty === "intermediate" ? "Intermediate" : "Beginner",
    type: exercise.category || exercise.bodyPart || "Full Body",
    equipment: exercise.equipment || "Bodyweight",
    duration: "12m",
    calories: 0,
    image: exercise.imageUrl || exercise.gifUrl || fallbackImage
  };
}

export function useMoveData() {
  const { user } = useAuth();
  const [data, setData] = useState<MoveData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      const exerciseCatalogCount = await exerciseService.getExerciseCount();
      const exercises = (await exerciseService.getExercisesWithFilters({ limit: 24 })).map(mapExercise);
      const workoutOfDay = await exerciseService.getWorkoutOfTheDay();
      let stats = { calories: 0, activeMinutes: 0, exercises: 0 };
      if (user?.id) {
        const [summary, workouts, steps] = await Promise.all([getDailySummary(user.id), getTodayWorkouts(user.id), getTodaySteps(user.id)]);
        stats = {
          calories: Number(summary?.caloriesBurned ?? 0),
          activeMinutes: Number(summary?.workoutMinutes ?? workouts.reduce((total, log) => total + Number(log.durationMinutes ?? 0), 0)),
          exercises: Number(summary?.totalWorkouts ?? workouts.length) + Math.floor(Number(steps.stepCount ?? 0) / 1000)
        };
      }
      const workout = workoutOfDay ? mapExercise(workoutOfDay) : exercises[0];
      setData({
        stats,
        workout: { title: workout?.name ?? "Workout of the Day", duration: workout?.duration ?? "12m", level: workout?.level ?? "Beginner", exercises: 1, image: workout?.image ?? fallbackImage },
        categories: ["All", "Home", "Gym", "Studio"],
        exercises,
        exerciseCatalogCount: exerciseCatalogCount || EXERCISE_CATALOG_FALLBACK_COUNT
      });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load your movement data.");
      setData({ stats: { calories: 0, activeMinutes: 0, exercises: 0 }, workout: { title: "Workout of the Day", duration: "12m", level: "Beginner", exercises: 1, image: fallbackImage }, categories: ["All", "Home", "Gym", "Studio"], exercises: [], exerciseCatalogCount: EXERCISE_CATALOG_FALLBACK_COUNT });
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { void refresh(); }, [refresh]);
  return { data, loading, error, refresh };
}
