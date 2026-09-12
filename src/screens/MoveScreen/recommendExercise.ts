import type { DatasetExercise } from "../../services/ExerciseService";
import type { UserProfile } from "../../data/profile";

// Location and experience are hard constraints; the goal narrows the matching
// movements. Never substitute an unrelated location or level for an empty pool.
export function recommendationCandidates(catalog: DatasetExercise[], profile: UserProfile) {
  const preferences = profile.personalization;
  const location = preferences?.preferredWorkoutType ?? "mixed";
  const level = preferences?.experienceLevel === "intermediate" || preferences?.experienceLevel === "advanced" ? "intermediate" : "beginner";
  const goal = preferences?.primaryGoal ?? profile.fitnessGoal ?? "maintain";
  return catalog.filter((exercise) => {
    if (exercise.difficulty !== level) return false;
    if (["home", "gym", "studio"].includes(location) && exercise.workoutType !== location) return false;
    if (location === "outdoor" && !/^(body weight|bodyweight|none)$/i.test(exercise.equipment?.trim() ?? "")) return false;
    const text = [exercise.name, exercise.category, exercise.bodyPart, exercise.target].join(" ").toLowerCase();
    const stretch = /stretch|mobility|massage/.test(text);
    const cardio = /cardio|aerobic|running|jog|jump|skipping|cycling|bicycl|elliptical|treadmill|burpee|mountain climber/.test(text);
    if (goal === "build_muscle") return !stretch && !cardio;
    if (goal === "improve_endurance") return cardio && !stretch;
    if (goal === "lose_fat") return !stretch;
    return true;
  });
}

export function nextRecommendation(candidates: DatasetExercise[], previousId?: string, random = Math.random) {
  const alternatives = candidates.filter((exercise) => exercise.id !== previousId);
  const pool = alternatives.length ? alternatives : candidates;
  return pool.length ? pool[Math.min(pool.length - 1, Math.floor(Math.max(0, random()) * pool.length))] : undefined;
}
