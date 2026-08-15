import { loadTodayFoodLogs, type FoodLog } from "../data/foodLogsRepository";
import { loadTodayHealthSummary } from "../data/healthSync";
import { todaySummary } from "../data/mockHealth";
import type { UserProfile } from "../data/profile";
import { loadTodayWorkouts, type WorkoutLog } from "../data/workoutsRepository";
import i18n from "../i18n";
import { formatLocalizedDate } from "../utils/localeFormat";
import { getTodaySteps, syncStepsToSupabase, type StepSource } from "./HealthService";
import { generateDailyInsight } from "./InsightService";
import { getDailySummary, rebuildDailySummaryForDate } from "./DailySummaryService";

export type TodayData = {
  greeting: string;
  dateLabel: string;
  profileName: string;
  avatarInitial: string;
  steps: number;
  stepGoal: number;
  distanceKm: number;
  activeMinutes: number;
  caloriesBurned: number;
  caloriesConsumed: number;
  netEnergy: number;
  netEnergyStatus: "deficit" | "balanced" | "surplus";
  macros: {
    protein: TodayMacro;
    carbs: TodayMacro;
    fat: TodayMacro;
  };
  workouts: WorkoutLog[];
  foodLogs: FoodLog[];
  insight: string;
  source: StepSource;
};

export type TodayMacro = {
  current: number;
  goal: number;
};

type LoadTodayDataInput = {
  userId?: string;
  email?: string;
  fullName?: string;
  profile: UserProfile;
  now?: Date;
};

export async function loadTodayData({ userId, email, fullName, profile, now = new Date() }: LoadTodayDataInput): Promise<TodayData> {
  const [healthSummary, stepRecord, foodLogs, workouts] = await Promise.all([
    loadTodayHealthSummary(),
    userId ? syncStepsToSupabase(userId).catch(() => getTodaySteps(userId, now)) : getTodaySteps(undefined, now),
    userId ? loadTodayFoodLogs(userId, now) : Promise.resolve([]),
    userId ? loadTodayWorkouts(userId, now) : Promise.resolve([])
  ]);
  const summary = userId
    ? await rebuildDailySummaryForDate(userId, now).catch(() => getDailySummary(userId, toDateKey(now)).catch(() => null))
    : null;
  const steps = summary?.totalSteps || stepRecord.stepCount || healthSummary.steps || todaySummary.steps;
  const caloriesConsumed = summary?.totalCalories || sum(foodLogs, "calories") || healthSummary.caloriesConsumed || todaySummary.caloriesConsumed;
  const workoutMinutes = summary?.workoutMinutes || workouts.reduce((total, workout) => total + (workout.durationMinutes ?? 0), 0);
  const caloriesBurned = summary?.caloriesBurned || estimateCaloriesBurned(steps, workoutMinutes, profile.weightKg);
  const stepGoal = profile.dailyStepGoal ?? healthSummary.stepGoal ?? todaySummary.stepGoal;
  const activeMinutes = workoutMinutes || healthSummary.activeMinutes || todaySummary.activeMinutes;
  const distanceKm = estimateDistanceKm(steps, profile.heightCm);
  const macros = {
    protein: {
      current: round(summary?.totalProtein ?? sum(foodLogs, "proteinG")),
      goal: profile.dailyProteinGoal ?? 150
    },
    carbs: {
      current: round(summary?.totalCarbs ?? sum(foodLogs, "carbsG")),
      goal: profile.dailyCarbsGoal ?? 200
    },
    fat: {
      current: round(summary?.totalFat ?? sum(foodLogs, "fatG")),
      goal: profile.dailyFatGoal ?? 65
    }
  };
  const profileName = getProfileName(profile, email, fullName);
  const netEnergy = summary?.netEnergy ?? caloriesConsumed - caloriesBurned;
  const dataWithoutInsight = {
    greeting: buildGreeting(now),
    dateLabel: formatLocalizedDate(now, i18n.language, {
      weekday: "long",
      month: "short",
      day: "numeric"
    }),
    profileName,
    avatarInitial: profileName.slice(0, 1).toUpperCase(),
    steps,
    stepGoal,
    distanceKm,
    activeMinutes,
    caloriesBurned,
    caloriesConsumed,
    netEnergy,
    netEnergyStatus: getNetEnergyStatus(netEnergy),
    macros,
    workouts,
    foodLogs,
    source: stepRecord.source
  } satisfies Omit<TodayData, "insight">;

  return {
    ...dataWithoutInsight,
    insight: generateDailyInsight(dataWithoutInsight)
  };
}

function buildGreeting(now: Date) {
  const hour = now.getHours();

  if (hour < 12) {
    return "Good Morning";
  }

  if (hour < 18) {
    return "Good Afternoon";
  }

  return "Good Evening";
}

function getProfileName(profile: UserProfile, email?: string, fullName?: string) {
  return profile.fullName?.trim() || fullName?.trim() || email?.split("@")[0] || "FitAI Member";
}

function getNetEnergyStatus(netEnergy: number): TodayData["netEnergyStatus"] {
  if (netEnergy > 150) {
    return "surplus";
  }

  if (netEnergy < -150) {
    return "deficit";
  }

  return "balanced";
}

function estimateDistanceKm(steps: number, heightCm?: number) {
  const strideMeters = heightCm ? heightCm * 0.00415 : 0.74;

  return round((steps * strideMeters) / 1000);
}

function estimateCaloriesBurned(steps: number, workoutMinutes: number, weightKg = 70) {
  const stepCalories = steps * Math.max(0.035, weightKg * 0.00055);
  const workoutCalories = workoutMinutes * Math.max(5, weightKg * 0.095);
  return Math.round(stepCalories + workoutCalories);
}

function sum<T extends Record<string, unknown>>(items: T[], key: keyof T) {
  return items.reduce((total, item) => {
    const value = item[key];
    return total + (typeof value === "number" ? value : 0);
  }, 0);
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}

function toDateKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}
