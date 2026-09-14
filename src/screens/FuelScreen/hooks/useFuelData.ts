import { useAuth } from "../../../data/auth";
import { useProfile } from "../../../data/profile";
import { createFoodLog, deleteFoodLog, getFoodLogsInRange, updateFoodLog, type FoodLog, type FoodLogInput, type MealType } from "../../../services/FoodService";
import { getTodayWater, getWaterGoal, logWater } from "../../../services/WaterService";
import { emitFoodLogsChanged } from "../../../services/AppEvents";
import { useCallback, useEffect, useMemo, useState } from "react";

export type Macro = { current: number; goal: number };
export type MealName = "Breakfast" | "Lunch" | "Dinner" | "Snacks";
export type FuelData = {
  calories: { consumed: number; goal: number; left: number; percentage: number };
  macros: { protein: Macro; carbs: Macro; fat: Macro };
  date: string;
  water: { current: number; goal: number };
  meals: Record<MealName, string[]>;
  logs: FoodLog[];
  aiMessage: string;
};

const EMPTY_MACROS = { protein: 0, carbs: 0, fat: 0 };

function formatDate(date: Date) {
  const isToday = date.toDateString() === new Date().toDateString();
  return `${isToday ? "Today" : date.toLocaleDateString(undefined, { weekday: "short" })}, ${date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
}

function dayBounds(date: Date) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}

function mealName(type: MealType): MealName {
  return type === "Snack" ? "Snacks" : type;
}

function buildData(date: Date, logs: FoodLog[], waterMl: number, waterGoalMl: number, calorieGoal: number, proteinGoal: number, carbsGoal: number, fatGoal: number): FuelData {
  const consumed = logs.reduce((sum, log) => sum + log.calories, 0);
  const macros = logs.reduce((totals, log) => ({ protein: totals.protein + log.proteinG, carbs: totals.carbs + log.carbsG, fat: totals.fat + log.fatG }), EMPTY_MACROS);
  const meals = { Breakfast: [], Lunch: [], Dinner: [], Snacks: [] } as Record<MealName, string[]>;
  logs.forEach((log) => meals[mealName(log.mealType)].push(log.foodName));
  return {
    calories: { consumed, goal: calorieGoal, left: Math.max(calorieGoal - consumed, 0), percentage: calorieGoal > 0 ? Math.min(Math.round((consumed / calorieGoal) * 100), 100) : 0 },
    macros: { protein: { current: macros.protein, goal: proteinGoal }, carbs: { current: macros.carbs, goal: carbsGoal }, fat: { current: macros.fat, goal: fatGoal } },
    date: formatDate(date),
    water: { current: waterMl / 1000, goal: waterGoalMl / 1000 },
    meals,
    logs,
    aiMessage: consumed > 0 ? "Small choices add up. Keep your next meal balanced and visible." : "Log your first meal to make today's fuel plan visible."
  };
}

export function useFuelData() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [data, setData] = useState<FuelData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  const load = useCallback(async (date: Date) => {
    setLoading(true);
    setError(undefined);
    const calorieGoal = Number(profile.dailyCalorieGoal ?? 2000);
    const waterGoalFallback = Number(profile.weightKg ?? 70) * 33;
    if (!user?.id) {
      setData(buildData(date, [], 0, waterGoalFallback, calorieGoal, Number(profile.dailyProteinGoal ?? 0), Number(profile.dailyCarbsGoal ?? 0), Number(profile.dailyFatGoal ?? 0)));
      setLoading(false);
      return;
    }
    try {
      const { start, end } = dayBounds(date);
      const [logs, waterMl, waterGoalMl] = await Promise.all([getFoodLogsInRange(user.id, start, end), getTodayWater(user.id, date), getWaterGoal(user.id, Number(profile.weightKg ?? 70))]);
      setData(buildData(date, logs, waterMl, waterGoalMl, calorieGoal, Number(profile.dailyProteinGoal ?? 0), Number(profile.dailyCarbsGoal ?? 0), Number(profile.dailyFatGoal ?? 0)));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load your fuel data.");
      setData(buildData(date, [], 0, waterGoalFallback, calorieGoal, Number(profile.dailyProteinGoal ?? 0), Number(profile.dailyCarbsGoal ?? 0), Number(profile.dailyFatGoal ?? 0)));
    } finally {
      setLoading(false);
    }
  }, [profile.dailyCalorieGoal, profile.dailyCarbsGoal, profile.dailyFatGoal, profile.dailyProteinGoal, profile.weightKg, user?.id]);

  useEffect(() => { void load(selectedDate); }, [load, selectedDate]);
  const setDate = useCallback((date: Date) => setSelectedDate(new Date(date)), []);
  const refresh = useCallback(async () => load(selectedDate), [load, selectedDate]);
  const addFoodLog = useCallback(async (input: Omit<FoodLogInput, "userId">) => {
    if (!user?.id) throw new Error("Please sign in before logging food.");
    await createFoodLog({ ...input, userId: user.id });
    await load(selectedDate);
    emitFoodLogsChanged({ date: selectedDate.toISOString() });
  }, [load, selectedDate, user?.id]);
  const addWater = useCallback(async (amountMl: number) => {
    if (!user?.id) throw new Error("Please sign in before logging water.");
    await logWater(user.id, amountMl, selectedDate);
    await load(selectedDate);
  }, [load, selectedDate, user?.id]);
  const updateFood = useCallback(async (logId: string, input: Omit<FoodLogInput, "userId">) => {
    if (!user?.id) throw new Error("Please sign in before editing food.");
    await updateFoodLog(logId, user.id, input);
    await load(selectedDate);
    emitFoodLogsChanged({ date: selectedDate.toISOString() });
  }, [load, selectedDate, user?.id]);
  const deleteFood = useCallback(async (logId: string) => {
    if (!user?.id) throw new Error("Please sign in before deleting food.");
    await deleteFoodLog(logId, user.id);
    await load(selectedDate);
    emitFoodLogsChanged({ date: selectedDate.toISOString() });
  }, [load, selectedDate, user?.id]);
  const dateLabel = useMemo(() => data?.date ?? formatDate(selectedDate), [data?.date, selectedDate]);
  return { data, loading, error, selectedDate, dateLabel, setDate, refresh, addFoodLog, addWater, updateFood, deleteFood };
}
