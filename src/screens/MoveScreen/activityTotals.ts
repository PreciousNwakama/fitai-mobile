import type { WorkoutLog } from "../../services/WorkoutService";
import type { DailySummary } from "../../services/DailySummaryService";

export function activityTotals(workouts: WorkoutLog[], summary: DailySummary | null | undefined, weightKg = 70) {
  const weight = Number.isFinite(weightKg) && weightKg > 0 ? weightKg : 70;
  let activeMinutes = 0;
  let workoutCalories = 0;
  for (const workout of workouts) {
    let minutes = Math.max(0, Number(workout.durationMinutes ?? 0));
    try {
      const notes = JSON.parse(workout.notes ?? "{}");
      if (notes.source === "move-session" && Number.isFinite(notes.activeSeconds) && notes.activeSeconds >= 0) minutes = notes.activeSeconds / 60;
    } catch { /* Earlier workout notes are plain text. */ }
    activeMinutes += minutes;
    const met = workout.intensity === "high" ? 8 : workout.intensity === "low" ? 4.5 : 6.5;
    workoutCalories += met * 3.5 * weight / 200 * minutes;
  }
  const stepCalories = (summary?.totalSteps ?? 0) * Math.max(0.035, weight * 0.00055);
  return { calories: Math.round(stepCalories + workoutCalories), activeMinutes: Math.round(activeMinutes * 10) / 10 };
}
