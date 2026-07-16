import { supabase } from "../lib/supabase";

export type WaterLog = {
  id: string;
  userId: string;
  amountMl: number;
  loggedAt: string;
};

type WaterLogRow = {
  id: string;
  user_id: string;
  amount_ml: number;
  logged_at: string;
};

export async function logWater(userId: string, amountMl: number, now = new Date()) {
  if (!supabase) {
    return null;
  }

  const loggedAt = now.toISOString();
  const { data, error } = await supabase
    .from("water_logs")
    .insert({
      user_id: userId,
      amount_ml: Math.max(0, Math.round(amountMl)),
      logged_at: loggedAt
    })
    .select("*")
    .single<WaterLogRow>();

  if (error) {
    throw error;
  }

  await updateWaterDailySummary(userId, now);
  return mapWaterLogRow(data);
}

export async function getTodayWater(userId: string, now = new Date()) {
  if (!supabase) {
    return 0;
  }

  const { start, end } = getLocalDayBounds(now);
  const { data, error } = await supabase
    .from("water_logs")
    .select("amount_ml")
    .eq("user_id", userId)
    .gte("logged_at", start.toISOString())
    .lt("logged_at", end.toISOString());

  if (error) {
    throw error;
  }

  return data.reduce((total, row) => total + Number(row.amount_ml ?? 0), 0);
}

export async function getWaterGoal(userId: string, fallbackWeightKg = 70) {
  if (!supabase) {
    return clampWaterGoal(fallbackWeightKg);
  }

  const { data, error } = await supabase.from("profiles").select("weight_kg, daily_water_goal").eq("id", userId).maybeSingle();
  if (error) {
    throw error;
  }

  const profileWaterGoal = Number(data?.daily_water_goal ?? 0);
  if (profileWaterGoal > 0) {
    return profileWaterGoal <= 10 ? Math.round(profileWaterGoal * 1000) : Math.round(profileWaterGoal);
  }

  return clampWaterGoal(Number(data?.weight_kg ?? fallbackWeightKg));
}

export async function getWeekWater(userId: string, now = new Date()) {
  if (!supabase) {
    return {};
  }

  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);

  const { data, error } = await supabase
    .from("water_logs")
    .select("amount_ml, logged_at")
    .eq("user_id", userId)
    .gte("logged_at", start.toISOString())
    .order("logged_at", { ascending: false });

  if (error) {
    throw error;
  }

  return data.reduce<Record<string, number>>((grouped, row) => {
    const date = String(row.logged_at).slice(0, 10);
    grouped[date] = (grouped[date] ?? 0) + Number(row.amount_ml ?? 0);
    return grouped;
  }, {});
}

export async function updateWaterDailySummary(userId: string, now = new Date()) {
  if (!supabase) {
    return null;
  }

  const date = toDateKey(now);
  const totalWaterMl = await getTodayWater(userId, now);
  const { data, error } = await supabase
    .from("daily_summaries")
    .upsert(
      {
        user_id: userId,
        date,
        total_water_ml: totalWaterMl,
        updated_at: new Date().toISOString()
      },
      { onConflict: "user_id,date" }
    )
    .select("*")
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

function clampWaterGoal(weightKg: number) {
  const baseMl = Math.round((weightKg || 70) * 33 / 100) * 100;
  return Math.min(Math.max(baseMl, 2000), 4000);
}

function mapWaterLogRow(row: WaterLogRow): WaterLog {
  return {
    id: row.id,
    userId: row.user_id,
    amountMl: Number(row.amount_ml ?? 0),
    loggedAt: row.logged_at
  };
}

function getLocalDayBounds(now: Date) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(start.getDate() + 1);

  return { start, end };
}

function toDateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}
