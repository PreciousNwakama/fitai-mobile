import { useCallback, useEffect, useMemo, useState } from "react";

import {
  createFoodLog,
  deleteFoodLog,
  getDailySummary,
  getMealCalorieTarget,
  getTodayFoodLogs,
  updateFoodLog,
  type FoodLog,
  type FoodLogInput,
  type MealType
} from "../services/FoodService";
import { getTodayWater } from "../services/WaterService";

export function useFoodLogs(userId?: string, dailyCalorieGoal = 2000) {
  const [loading, setLoading] = useState(false);
  const [foodLogs, setFoodLogs] = useState<FoodLog[]>([]);
  const [dailySummary, setDailySummary] = useState<Record<string, unknown> | null>(null);
  const [waterIntake, setWaterIntake] = useState(0);
  const [error, setError] = useState<string | undefined>();

  const refresh = useCallback(async () => {
    if (!userId) {
      setFoodLogs([]);
      setDailySummary(null);
      setWaterIntake(0);
      return;
    }

    setLoading(true);
    setError(undefined);

    try {
      const [logs, summary, water] = await Promise.all([
        getTodayFoodLogs(userId),
        getDailySummary(userId),
        getTodayWater(userId)
      ]);
      setFoodLogs(logs);
      setDailySummary(summary);
      setWaterIntake(water);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load food logs.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const mealLogs = useMemo(() => {
    const grouped = {} as Record<MealType, { foods: FoodLog[]; total: number; target: number }>;
    (["Breakfast", "Lunch", "Dinner", "Snack"] as MealType[]).forEach((mealType) => {
      const foods = foodLogs.filter((log) => log.mealType === mealType);
      grouped[mealType] = {
        foods,
        total: foods.reduce((sum, food) => sum + food.calories, 0),
        target: getMealCalorieTarget(dailyCalorieGoal, mealType)
      };
    });
    return grouped;
  }, [dailyCalorieGoal, foodLogs]);

  const addFoodLog = useCallback(
    async (input: FoodLogInput) => {
      const result = await createFoodLog(input);
      await refresh();
      return result;
    },
    [refresh]
  );

  const removeFoodLog = useCallback(
    async (logId: string) => {
      if (!userId) {
        return;
      }

      await deleteFoodLog(logId, userId);
      await refresh();
    },
    [refresh, userId]
  );

  const editFoodLog = useCallback(
    async (logId: string, input: Omit<FoodLogInput, "userId">) => {
      if (!userId) {
        return null;
      }

      const result = await updateFoodLog(logId, userId, input);
      await refresh();
      return result;
    },
    [refresh, userId]
  );

  return {
    loading,
    error,
    foodLogs,
    dailySummary,
    waterIntake,
    mealLogs,
    addFoodLog,
    deleteFoodLog: removeFoodLog,
    updateFoodLog: editFoodLog,
    getMealCalorieTarget: (mealType: MealType) => getMealCalorieTarget(dailyCalorieGoal, mealType),
    refresh
  };
}
