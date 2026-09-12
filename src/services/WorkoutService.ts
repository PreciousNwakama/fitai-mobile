import exercisesData from "../data/exercises.json";
import routinesData from "../data/workouts.json";
import { supabase } from "../lib/supabase";
import { captureApiError } from "./CrashReportingService";
import { rebuildDailySummaryForDate } from "./DailySummaryService";
import { trackAppEvent } from "./EventTrackingService";

export type WorkoutGoal = "lose_fat" | "build_muscle" | "improve_endurance";
export type WorkoutDifficulty = "beginner" | "intermediate" | "advanced";
export type WorkoutIntensity = "low" | "medium" | "high";

export type Exercise = {
  id: string;
  name: string;
  muscle_group: string[];
  gif_url: string;
  instructions: string;
  equipment: string;
};

export type RoutineExercise = {
  exercise_id: string;
  sets: number;
  reps: number;
  rest_seconds: number;
};

export type WorkoutRoutine = {
  id: string;
  name: string;
  goal: WorkoutGoal;
  difficulty: WorkoutDifficulty;
  duration: number;
  exercises: RoutineExercise[];
};

export type WorkoutExerciseDetail = RoutineExercise & {
  exercise: Exercise;
};

export type WorkoutDetails = Omit<WorkoutRoutine, "exercises"> & {
  exercises: WorkoutExerciseDetail[];
};

export type WorkoutLog = {
  id: string;
  userId: string;
  routineName: string;
  routineTitle: string;
  goal?: string;
  durationMinutes?: number;
  exercisesCompleted: number;
  totalExercises: number;
  intensity?: WorkoutIntensity;
  notes?: string;
  loggedAt: string;
  completedAt: string;
};

export type WorkoutLogInput = {
  clientId?: string;
  userId: string;
  routineName: string;
  goal?: string;
  durationMinutes?: number;
  exercisesCompleted: number;
  totalExercises: number;
  intensity: WorkoutIntensity;
  notes?: string;
  exerciseLogs?: Array<{
    exerciseName: string;
    setsCompleted: number;
    repsCompleted: number;
    weightUsed?: number;
  }>;
};

type WorkoutLogRow = {
  id: string;
  user_id: string;
  routine_name?: string | null;
  routine_title?: string | null;
  goal?: string | null;
  duration_minutes: number | null;
  exercises_completed?: number | null;
  total_exercises?: number | null;
  intensity?: WorkoutIntensity | null;
  notes?: string | null;
  logged_at?: string | null;
  completed_at?: string | null;
};

export const exercises = exercisesData.exercises as Exercise[];
export const workoutRoutines = routinesData.routines as WorkoutRoutine[];

export function getWorkoutsByGoal(goal: WorkoutGoal | "all" = "all") {
  if (goal === "all") {
    return workoutRoutines;
  }

  return workoutRoutines.filter((routine) => routine.goal === goal);
}

export function getWorkoutDetails(routineId: string): WorkoutDetails | undefined {
  const routine = workoutRoutines.find((item) => item.id === routineId);
  if (!routine) {
    return undefined;
  }

  return {
    ...routine,
    exercises: routine.exercises.map((entry) => ({
      ...entry,
      exercise: exercises.find((exercise) => exercise.id === entry.exercise_id) ?? exercises[0]
    }))
  };
}

export function getRecommendedWorkout(goal?: string) {
  const normalizedGoal = normalizeGoal(goal);
  return getWorkoutsByGoal(normalizedGoal)[0] ?? workoutRoutines[0];
}

export async function logWorkout(userId: string, data: Omit<WorkoutLogInput, "userId">) {
  if (!supabase) {
    return null;
  }

  const loggedAt = new Date().toISOString();
  const { data: workoutLog, error } = await supabase
    .from("workout_logs")
    .upsert({
      ...(data.clientId ? { id: data.clientId } : {}),
      user_id: userId,
      routine_name: data.routineName,
      routine_title: data.routineName,
      goal: data.goal ?? null,
      duration_minutes: data.durationMinutes ? Math.max(0, Math.round(data.durationMinutes)) : null,
      exercises_completed: data.exercisesCompleted,
      total_exercises: data.totalExercises,
      intensity: data.intensity,
      notes: data.notes ?? null,
      logged_at: loggedAt,
      completed_at: loggedAt
    })
    .select("*")
    .single<WorkoutLogRow>();

  if (error) {
    captureApiError(error, {
      service: "WorkoutService",
      operation: "logWorkout",
      table: "workout_logs"
    });
    throw error;
  }

  if (data.exerciseLogs?.length) {
    const { error: exerciseError } = await supabase.from("workout_exercise_logs").insert(
      data.exerciseLogs.map((exerciseLog) => ({
        workout_log_id: workoutLog.id,
        exercise_name: exerciseLog.exerciseName,
        sets_completed: exerciseLog.setsCompleted,
        reps_completed: exerciseLog.repsCompleted,
        weight_used: exerciseLog.weightUsed ?? null
      }))
    );

    if (exerciseError) {
      captureApiError(exerciseError, {
        service: "WorkoutService",
        operation: "logWorkoutExercises",
        table: "workout_exercise_logs"
      });
      throw exerciseError;
    }
  }

  void trackAppEvent(userId, "complete_workout", {
    routineName: data.routineName,
    durationMinutes: data.durationMinutes,
    exercisesCompleted: data.exercisesCompleted,
    totalExercises: data.totalExercises,
    intensity: data.intensity
  });

  await rebuildDailySummaryForDate(userId, new Date(loggedAt));

  return mapWorkoutLogRow(workoutLog);
}

export async function createWorkoutLog(input: {
  userId: string;
  routineTitle: string;
  goal?: string;
  durationMinutes?: number;
}) {
  return logWorkout(input.userId, {
    routineName: input.routineTitle,
    goal: input.goal,
    durationMinutes: input.durationMinutes,
    exercisesCompleted: 1,
    totalExercises: 1,
    intensity: "medium"
  });
}

export async function getWorkoutHistory(userId: string, limit = 30) {
  if (!supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from("workout_logs")
    .select("*")
    .eq("user_id", userId)
    .order("logged_at", { ascending: false })
    .limit(limit)
    .returns<WorkoutLogRow[]>();

  if (error) {
    throw error;
  }

  return data.map(mapWorkoutLogRow);
}

export async function getWeeklyWorkouts(userId: string, now = new Date()) {
  const { start, end } = getWeekBounds(now);
  const logs = await getWorkoutsInRange(userId, start, end);

  return {
    count: logs.length,
    durationMinutes: logs.reduce((total, log) => total + (log.durationMinutes ?? 0), 0),
    exercisesCompleted: logs.reduce((total, log) => total + log.exercisesCompleted, 0),
    logs
  };
}

export async function getTodayWorkouts(userId: string, now = new Date()) {
  const { start, end } = getLocalDayBounds(now);
  return getWorkoutsInRange(userId, start, end);
}

export async function getWorkoutsInRange(userId: string, start: Date, end: Date) {
  if (!supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from("workout_logs")
    .select("*")
    .eq("user_id", userId)
    .gte("logged_at", start.toISOString())
    .lt("logged_at", end.toISOString())
    .order("logged_at", { ascending: false })
    .returns<WorkoutLogRow[]>();

  if (error) {
    throw error;
  }

  return data.map(mapWorkoutLogRow);
}

export function normalizeGoal(goal?: string): WorkoutGoal {
  const normalized = goal?.toLowerCase();
  if (normalized === "build muscle" || normalized === "build_muscle") {
    return "build_muscle";
  }
  if (normalized === "improve endurance" || normalized === "improve_endurance" || normalized === "endurance") {
    return "improve_endurance";
  }
  return "lose_fat";
}

export function getGoalLabel(goal: WorkoutGoal | "all") {
  switch (goal) {
    case "build_muscle":
      return "Build Muscle";
    case "improve_endurance":
      return "Endurance";
    case "lose_fat":
      return "Lose Fat";
    default:
      return "All";
  }
}

export function getIntensityFromDifficulty(difficulty: WorkoutDifficulty): WorkoutIntensity {
  if (difficulty === "advanced") {
    return "high";
  }
  if (difficulty === "beginner") {
    return "low";
  }
  return "medium";
}

function getLocalDayBounds(now: Date) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(start.getDate() + 1);

  return { start, end };
}

function getWeekBounds(now: Date) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - start.getDay());

  const end = new Date(start);
  end.setDate(start.getDate() + 7);

  return { start, end };
}

function mapWorkoutLogRow(row: WorkoutLogRow): WorkoutLog {
  const loggedAt = row.logged_at ?? row.completed_at ?? new Date().toISOString();
  const routineName = row.routine_name ?? row.routine_title ?? "Workout";

  return {
    id: row.id,
    userId: row.user_id,
    routineName,
    routineTitle: routineName,
    goal: row.goal ?? undefined,
    durationMinutes: row.duration_minutes ?? undefined,
    exercisesCompleted: Number(row.exercises_completed ?? 0),
    totalExercises: Number(row.total_exercises ?? 0),
    intensity: row.intensity ?? undefined,
    notes: row.notes ?? undefined,
    loggedAt,
    completedAt: loggedAt
  };
}
