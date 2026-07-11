import { supabase } from "../lib/supabase";
import type { FitnessGoal } from "./profile";

export type WorkoutLog = {
  id: string;
  userId: string;
  routineTitle: string;
  goal?: FitnessGoal;
  durationMinutes?: number;
  completedAt: string;
};

export type WorkoutLogInput = {
  userId: string;
  routineTitle: string;
  goal?: FitnessGoal;
  durationMinutes?: number;
};

type WorkoutRow = {
  id: string;
  user_id: string;
  routine_title: string;
  goal: FitnessGoal | null;
  duration_minutes: number | null;
  completed_at: string;
};

export async function loadTodayWorkouts(userId: string, now = new Date()) {
  if (!supabase) {
    return [];
  }

  const { start, end } = getLocalDayBounds(now);
  return loadWorkoutsInRange(userId, start, end);
}

export async function loadWorkoutsInRange(userId: string, start: Date, end: Date) {
  if (!supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from("workouts")
    .select("*")
    .eq("user_id", userId)
    .gte("completed_at", start.toISOString())
    .lt("completed_at", end.toISOString())
    .order("completed_at", { ascending: false })
    .returns<WorkoutRow[]>();

  if (error) {
    throw error;
  }

  return data.map(mapRowToWorkout);
}

export async function createWorkoutLog(input: WorkoutLogInput) {
  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase
    .from("workouts")
    .insert({
      user_id: input.userId,
      routine_title: input.routineTitle.trim(),
      goal: input.goal ?? null,
      duration_minutes: input.durationMinutes ? Math.max(0, Math.round(input.durationMinutes)) : null
    })
    .select("*")
    .single<WorkoutRow>();

  if (error) {
    throw error;
  }

  return mapRowToWorkout(data);
}

function getLocalDayBounds(now: Date) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(start.getDate() + 1);

  return { start, end };
}

function mapRowToWorkout(row: WorkoutRow): WorkoutLog {
  return {
    id: row.id,
    userId: row.user_id,
    routineTitle: row.routine_title,
    goal: row.goal ?? undefined,
    durationMinutes: row.duration_minutes ?? undefined,
    completedAt: row.completed_at
  };
}
