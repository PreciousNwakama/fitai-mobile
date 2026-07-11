import { supabase } from "../lib/supabase";

export type MealType = "Breakfast" | "Lunch" | "Dinner" | "Snack";

export type FoodLog = {
  id: string;
  userId: string;
  mealType: MealType;
  foodName: string;
  servingLabel?: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  loggedAt: string;
};

export type FoodLogInput = {
  userId: string;
  mealType: MealType;
  foodName: string;
  servingLabel?: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
};

type FoodLogRow = {
  id: string;
  user_id: string;
  meal_type: MealType;
  food_name: string;
  serving_label: string | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  logged_at: string;
};

export const mealTypes: MealType[] = ["Breakfast", "Lunch", "Dinner", "Snack"];

export async function loadTodayFoodLogs(userId: string, now = new Date()) {
  if (!supabase) {
    return [];
  }

  const { start, end } = getLocalDayBounds(now);
  return loadFoodLogsInRange(userId, start, end);
}

export async function loadFoodLogsInRange(userId: string, start: Date, end: Date) {
  if (!supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from("food_logs")
    .select("*")
    .eq("user_id", userId)
    .gte("logged_at", start.toISOString())
    .lt("logged_at", end.toISOString())
    .order("logged_at", { ascending: false })
    .returns<FoodLogRow[]>();

  if (error) {
    throw error;
  }

  return data.map(mapRowToFoodLog);
}

export async function createFoodLog(input: FoodLogInput) {
  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase
    .from("food_logs")
    .insert({
      user_id: input.userId,
      meal_type: input.mealType,
      food_name: input.foodName,
      serving_label: input.servingLabel?.trim() || null,
      calories: Math.max(0, Math.round(input.calories)),
      protein_g: Math.max(0, input.proteinG),
      carbs_g: Math.max(0, input.carbsG),
      fat_g: Math.max(0, input.fatG)
    })
    .select("*")
    .single<FoodLogRow>();

  if (error) {
    throw error;
  }

  return mapRowToFoodLog(data);
}

function getLocalDayBounds(now: Date) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(start.getDate() + 1);

  return { start, end };
}

function mapRowToFoodLog(row: FoodLogRow): FoodLog {
  return {
    id: row.id,
    userId: row.user_id,
    mealType: row.meal_type,
    foodName: row.food_name,
    servingLabel: row.serving_label ?? undefined,
    calories: row.calories,
    proteinG: Number(row.protein_g),
    carbsG: Number(row.carbs_g),
    fatG: Number(row.fat_g),
    loggedAt: row.logged_at
  };
}
