import type { FoodLog } from "./foodLogsRepository";
import type { WorkoutLog } from "./workoutsRepository";

export type ActivityCalendarDay = {
  key: string;
  label: string;
  dateLabel: string;
  foodCount: number;
  workoutCount: number;
  calories: number;
  workoutMinutes: number;
  score: number;
};

export type ActivityTimelineItem = {
  id: string;
  type: "food" | "workout";
  title: string;
  subtitle: string;
  timestamp: string;
};

export function getCurrentWeekBounds(now = new Date()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - start.getDay());

  const end = new Date(start);
  end.setDate(start.getDate() + 7);

  return { start, end };
}

export function buildActivityCalendar(foodLogs: FoodLog[], workouts: WorkoutLog[], now = new Date()) {
  const { start } = getCurrentWeekBounds(now);

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const key = toDateKey(date);
    const dayFoods = foodLogs.filter((food) => toDateKey(new Date(food.loggedAt)) === key);
    const dayWorkouts = workouts.filter((workout) => toDateKey(new Date(workout.completedAt)) === key);
    const calories = dayFoods.reduce((total, food) => total + food.calories, 0);
    const workoutMinutes = dayWorkouts.reduce((total, workout) => total + (workout.durationMinutes ?? 0), 0);

    return {
      key,
      label: new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(date),
      dateLabel: new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date),
      foodCount: dayFoods.length,
      workoutCount: dayWorkouts.length,
      calories,
      workoutMinutes,
      score: Math.min(dayFoods.length * 18 + dayWorkouts.length * 28 + Math.min(workoutMinutes, 60), 100)
    };
  });
}

export function buildActivityTimeline(foodLogs: FoodLog[], workouts: WorkoutLog[]) {
  const foodItems: ActivityTimelineItem[] = foodLogs.map((food) => ({
    id: `food-${food.id}`,
    type: "food",
    title: food.foodName,
    subtitle: `${food.mealType} · ${food.calories} kcal`,
    timestamp: food.loggedAt
  }));

  const workoutItems: ActivityTimelineItem[] = workouts.map((workout) => ({
    id: `workout-${workout.id}`,
    type: "workout",
    title: workout.routineTitle,
    subtitle: `${workout.goal ?? "Workout"} · ${workout.durationMinutes ?? 0} min`,
    timestamp: workout.completedAt
  }));

  return [...foodItems, ...workoutItems].sort(
    (first, second) => new Date(second.timestamp).getTime() - new Date(first.timestamp).getTime()
  );
}

function toDateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}
