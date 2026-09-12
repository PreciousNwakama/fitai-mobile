import type { MoveExercise } from "./hooks/useMoveData";

export function filterExercises(exercises: MoveExercise[], search: string, location: string, level: string, favorites: string[], favoritesOnly: boolean) {
  const query = search.trim().toLowerCase();
  const saved = new Set(favorites);
  return exercises.filter((exercise) =>
    (!query || [exercise.name, exercise.type, exercise.equipment].join(" ").toLowerCase().includes(query)) &&
    (location === "All" || exercise.workoutType === location.toLowerCase()) &&
    (level === "All" || exercise.level === level) &&
    (!favoritesOnly || saved.has(exercise.id)));
}
