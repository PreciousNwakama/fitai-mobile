import { supabase } from "../lib/supabase";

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
  totalWorkouts: number;
  workoutMinutes: number;
  caloriesBurned: number;
  netEnergy: number;
  lastSyncedAt?: string;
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
  total_workouts?: number | null;
  workout_minutes?: number | null;
  calories_burned?: number | null;
  net_energy?: number | null;
  last_synced_at?: string | null;
  updated_at: string | null;
};

type FoodLogSummaryRow = {
  calories: number | null;
  protein_g?: number | null;
  protein_grams?: number | null;
  carbs_g?: number | null;
  carbs_grams?: number | null;
  fat_g?: number | null;
  fat_grams?: number | null;
};

type WorkoutSummaryRow = {
  duration_minutes: number | null;
  intensity?: "low" | "medium" | "high" | null;
};

type StepSummaryRow = {
  step_count: number | null;
  source?: string | null;
  created_at?: string | null;
};

type WaterSummaryRow = {
  amount_ml: number | null;
};

type ProfileSummaryRow = {
  weight_kg?: number | null;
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

export async function rebuildDailySummaryForDate(userId: string, dateOrNow: Date | string = new Date()) {
  if (!supabase) {
    return null;
  }

  const date = typeof dateOrNow === "string" ? dateOrNow : toDateKey(dateOrNow);
  const { start, end } = getLocalDayBounds(parseDateKey(date));

  const [foodLogs, workouts, steps, waterLogs, profile] = await Promise.all([
    loadFoodTotals(userId, start, end),
    loadWorkoutTotals(userId, start, end),
    loadStepTotals(userId, date),
    loadWaterTotals(userId, start, end),
    loadProfileForSummary(userId)
  ]);

  const weightKg = Math.max(35, Number(profile?.weight_kg ?? 70));
  const stepCalories = estimateStepCalories(steps.totalSteps, weightKg);
  const workoutCalories = estimateWorkoutCalories(workouts.logs, weightKg);
  const caloriesBurned = Math.round(stepCalories + workoutCalories);
  const netEnergy = foodLogs.totalCalories - caloriesBurned;
  const syncedAt = new Date().toISOString();

  const payload = {
    user_id: userId,
    date,
    total_calories: foodLogs.totalCalories,
    total_protein: foodLogs.totalProtein,
    total_carbs: foodLogs.totalCarbs,
    total_fat: foodLogs.totalFat,
    total_water_ml: waterLogs.totalWaterMl,
    total_steps: steps.totalSteps,
    total_workouts: workouts.totalWorkouts,
    workout_minutes: workouts.workoutMinutes,
    calories_burned: caloriesBurned,
    net_energy: netEnergy,
    last_synced_at: syncedAt,
    updated_at: syncedAt
  };

  let { data, error } = await supabase
    .from("daily_summaries")
    .upsert(payload, { onConflict: "user_id,date" })
    .select("*")
    .maybeSingle<DailySummaryRow>();

  if (error && isMissingSummaryColumnError(error)) {
    const {
      workout_minutes: _workoutMinutes,
      calories_burned: _caloriesBurned,
      net_energy: _netEnergy,
      last_synced_at: _lastSyncedAt,
      ...legacyPayload
    } = payload;

    const retry = await supabase
      .from("daily_summaries")
      .upsert(legacyPayload, { onConflict: "user_id,date" })
      .select("*")
      .maybeSingle<DailySummaryRow>();

    data = retry.data;
    error = retry.error;
  }

  if (error) {
    throw error;
  }

  return data ? mapDailySummaryRow(data) : null;
}

export async function touchDailySummary(userId: string, dateOrNow: Date | string = new Date()) {
  return rebuildDailySummaryForDate(userId, dateOrNow);
}

async function loadFoodTotals(userId: string, start: Date, end: Date) {
  const { data, error } = await supabase!
    .from("food_logs")
    .select("calories, protein_g, protein_grams, carbs_g, carbs_grams, fat_g, fat_grams")
    .eq("user_id", userId)
    .gte("logged_at", start.toISOString())
    .lt("logged_at", end.toISOString())
    .returns<FoodLogSummaryRow[]>();

  if (error) {
    throw error;
  }

  return data.reduce(
    (totals, row) => ({
      totalCalories: totals.totalCalories + Number(row.calories ?? 0),
      totalProtein: roundMacro(totals.totalProtein + Number(row.protein_g ?? row.protein_grams ?? 0)),
      totalCarbs: roundMacro(totals.totalCarbs + Number(row.carbs_g ?? row.carbs_grams ?? 0)),
      totalFat: roundMacro(totals.totalFat + Number(row.fat_g ?? row.fat_grams ?? 0))
    }),
    { totalCalories: 0, totalProtein: 0, totalCarbs: 0, totalFat: 0 }
  );
}

async function loadWorkoutTotals(userId: string, start: Date, end: Date) {
  const { data, error } = await supabase!
    .from("workout_logs")
    .select("duration_minutes, intensity")
    .eq("user_id", userId)
    .gte("logged_at", start.toISOString())
    .lt("logged_at", end.toISOString())
    .returns<WorkoutSummaryRow[]>();

  if (error) {
    throw error;
  }

  return {
    totalWorkouts: data.length,
    workoutMinutes: data.reduce((total, row) => total + Number(row.duration_minutes ?? 0), 0),
    logs: data
  };
}

async function loadStepTotals(userId: string, date: string) {
  const { data, error } = await supabase!
    .from("daily_steps")
    .select("step_count, source, created_at")
    .eq("user_id", userId)
    .eq("date", date)
    .order("created_at", { ascending: false })
    .returns<StepSummaryRow[]>();

  if (error) {
    return { totalSteps: 0 };
  }

  const preferred = data.find((row) => row.source === "phone_sensor" || row.source === "healthkit" || row.source === "healthconnect")
    ?? data.find((row) => row.source === "manual")
    ?? data[0];

  return { totalSteps: Number(preferred?.step_count ?? 0) };
}

async function loadWaterTotals(userId: string, start: Date, end: Date) {
  const { data, error } = await supabase!
    .from("water_logs")
    .select("amount_ml")
    .eq("user_id", userId)
    .gte("logged_at", start.toISOString())
    .lt("logged_at", end.toISOString())
    .returns<WaterSummaryRow[]>();

  if (error) {
    return { totalWaterMl: 0 };
  }

  return {
    totalWaterMl: data.reduce((total, row) => total + Number(row.amount_ml ?? 0), 0)
  };
}

async function loadProfileForSummary(userId: string) {
  const { data } = await supabase!
    .from("profiles")
    .select("weight_kg")
    .eq("id", userId)
    .maybeSingle<ProfileSummaryRow>();

  return data;
}

function estimateStepCalories(steps: number, weightKg: number) {
  return steps * Math.max(0.035, weightKg * 0.00055);
}

function estimateWorkoutCalories(workouts: WorkoutSummaryRow[], weightKg: number) {
  return workouts.reduce((total, workout) => {
    const minutes = Number(workout.duration_minutes ?? 0);
    const met = workout.intensity === "high" ? 8 : workout.intensity === "low" ? 4.5 : 6.5;
    return total + (met * 3.5 * weightKg / 200) * minutes;
  }, 0);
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
    totalWorkouts: Number(row.total_workouts ?? 0),
    workoutMinutes: Number(row.workout_minutes ?? 0),
    caloriesBurned: Number(row.calories_burned ?? 0),
    netEnergy: Number(row.net_energy ?? Number(row.total_calories ?? 0) - Number(row.calories_burned ?? 0)),
    lastSyncedAt: row.last_synced_at ?? undefined,
    updatedAt: row.updated_at ?? new Date().toISOString()
  };
}

function isMissingSummaryColumnError(error: unknown) {
  if (!error || typeof error !== "object") {
    return false;
  }

  const candidate = error as { code?: string; details?: string | null; message?: string | null };
  const text = `${candidate.code ?? ""} ${candidate.details ?? ""} ${candidate.message ?? ""}`.toLowerCase();
  return ["workout_minutes", "calories_burned", "net_energy", "last_synced_at"].some((column) => text.includes(column));
}

function getLocalDayBounds(now: Date) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(start.getDate() + 1);

  return { start, end };
}

function parseDateKey(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

function toDateKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

function roundMacro(value: number) {
  return Math.round(value * 10) / 10;
}
