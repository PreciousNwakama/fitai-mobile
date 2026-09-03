import { useCallback, useEffect, useState } from "react";
import { exerciseService, EXERCISE_CATALOG_FALLBACK_COUNT } from "../../../services/ExerciseService";

export type MoveExercise = { id: string; name: string; level: "Beginner" | "Intermediate" | "Advanced"; type: string; equipment: string; duration: string; calories: number; image: string };
export type MoveData = { stats: { calories: number; activeMinutes: number; exercises: number }; workout: { title: string; duration: string; level: string; exercises: number; image: string }; categories: string[]; exercises: MoveExercise[]; exerciseCatalogCount: number };

const MOCK: MoveData = {
  stats: { calories: 486, activeMinutes: 45, exercises: 132 },
  workout: { title: "Full Body Strength", duration: "24 min", level: "Intermediate", exercises: 4, image: "https://images.unsplash.com/photo-1518611012118-696072aa579a?w=1100&q=85" },
  categories: ["All", "Home", "Gym", "Studio"],
  exerciseCatalogCount: EXERCISE_CATALOG_FALLBACK_COUNT,
  exercises: [
    { id: "1", name: "Push Up", level: "Beginner", type: "Full Body", equipment: "Bodyweight", duration: "24m", calories: 135, image: "https://images.unsplash.com/photo-1616803689943-5601631c467b?w=700&q=85" },
    { id: "2", name: "Goblet Squat", level: "Intermediate", type: "Legs", equipment: "Dumbbell", duration: "18m", calories: 160, image: "https://images.unsplash.com/photo-1574680096145-d05b474e2155?w=700&q=85" },
    { id: "3", name: "Mountain Climbers", level: "Intermediate", type: "Core", equipment: "Bodyweight", duration: "12m", calories: 110, image: "https://images.unsplash.com/photo-1599058917212-d750089bc07e?w=700&q=85" },
    { id: "4", name: "Reverse Lunge", level: "Beginner", type: "Legs", equipment: "Bodyweight", duration: "16m", calories: 120, image: "https://images.unsplash.com/photo-1434608519344-49d77a699ded?w=700&q=85" },
    { id: "5", name: "Shoulder Press", level: "Intermediate", type: "Upper Body", equipment: "Dumbbell", duration: "20m", calories: 145, image: "https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=700&q=85" },
    { id: "6", name: "Mobility Flow", level: "Beginner", type: "Full Body", equipment: "Home", duration: "14m", calories: 85, image: "https://images.unsplash.com/photo-1518611012118-696072aa579a?w=700&q=85" }
  ]
};

export function useMoveData() {
  const [data, setData] = useState<MoveData | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    setLoading(true);
    await new Promise<void>((resolve) => setTimeout(resolve, 350));

    // Keep the polished preview cards local, but always source the library
    // total from Supabase so the headline never understates the catalog.
    const exerciseCatalogCount = await exerciseService.getExerciseCount();
    setData({ ...MOCK, stats: { ...MOCK.stats }, workout: { ...MOCK.workout }, exercises: [...MOCK.exercises], exerciseCatalogCount });
    setLoading(false);
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  return { data, loading, refresh };
}
