import { supabase } from "../lib/supabase";
import type { FoodLog } from "./FoodService";
import { summarizeFoodLogs } from "./FoodService";
import { getTodayWater } from "./WaterService";

export type DailySummary = {
  id: string;
  userId: string;
  date: string;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  totalWaterMl: number;
  totalSteps: number;
  updatedAt: string;
};

type DailySummaryRow = {
  id: string;
  user_id: string;
  date: string;
  total_calories: number | null;
  total_protein: number | null;
  total_carbs: number | null;
  total_fat: number | null;
  total_water_ml: number | null;
  total_steps: number | null;
  updated_at: string | null;
};

export async function getDailySummary(userId: string, date = toDateKey(new Date())) {
  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase
    .from("daily_summaries")
    .select("*")
    .eq("user_id", userId)
    .eq("date", date)
    .maybeSingle<DailySummaryRow>();

  if (error) {
    throw error;
  }

  return data ? mapDailySummaryRow(data) : null;
}

export async function updateNutritionDailySummary(userId: string, logs: FoodLog[], date = toDateKey(new Date())) {
  if (!supabase) {
    return null;
  }

  const totals = summarizeFoodLogs(logs);
  const water = await getTodayWater(userId);
  const { data, error } = await supabase
    .from("daily_summaries")
    .upsert(
      {
        user_id: userId,
        date,
        total_calories: totals.calories,
        total_protein: totals.protein,
        total_carbs: totals.carbs,
        total_fat: totals.fat,
        total_water_ml: water,
        updated_at: new Date().toISOString()
      },
      { onConflict: "user_id,date" }
    )
    .select("*")
    .maybeSingle<DailySummaryRow>();

  if (error) {
    throw error;
  }

  return data ? mapDailySummaryRow(data) : null;
}

function mapDailySummaryRow(row: DailySummaryRow): DailySummary {
  return {
    id: row.id,
    userId: row.user_id,
    date: row.date,
    totalCalories: Number(row.total_calories ?? 0),
    totalProtein: Number(row.total_protein ?? 0),
    totalCarbs: Number(row.total_carbs ?? 0),
    totalFat: Number(row.total_fat ?? 0),
    totalWaterMl: Number(row.total_water_ml ?? 0),
    totalSteps: Number(row.total_steps ?? 0),
    updatedAt: row.updated_at ?? new Date().toISOString()
  };
}

function toDateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}
