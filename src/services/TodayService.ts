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
import type { DashboardFocus } from "./ProfileService";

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
  dashboardFocus: DashboardFocus;
  nextBestAction: string;
  coachLine: string;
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
  const fallbackStepRecord = {
    userId,
    stepCount: todaySummary.steps,
    source: "manual" as const,
    date: toDateKey(now)
  };
  const [healthSummary, stepRecord, foodLogs, workouts] = await Promise.all([
    loadTodayHealthSummary().catch(() => todaySummary),
    userId
      ? syncStepsToSupabase(userId)
          .catch(() => getTodaySteps(userId, now))
          .catch(() => fallbackStepRecord)
      : getTodaySteps(undefined, now).catch(() => fallbackStepRecord),
    userId ? loadTodayFoodLogs(userId, now).catch(() => []) : Promise.resolve([]),
    userId ? loadTodayWorkouts(userId, now).catch(() => []) : Promise.resolve([])
  ]);
  const summary = userId
    ? await rebuildDailySummaryForDate(userId, now).catch(() => getDailySummary(userId, toDateKey(now)).catch(() => null))
    : null;
  const loggedCalories = sum(foodLogs, "calories");
  const loggedWorkoutMinutes = workouts.reduce((total, workout) => total + (workout.durationMinutes ?? 0), 0);
  const steps = firstPositive(summary?.totalSteps, stepRecord.stepCount, healthSummary.steps, todaySummary.steps);
  const caloriesConsumed = firstPositive(summary?.totalCalories, loggedCalories, healthSummary.caloriesConsumed, todaySummary.caloriesConsumed);
  const workoutMinutes = firstPositive(summary?.workoutMinutes, loggedWorkoutMinutes, healthSummary.activeMinutes, 0);
  const caloriesBurned = firstPositive(summary?.caloriesBurned, estimateCaloriesBurned(steps, workoutMinutes, profile.weightKg));
  const stepGoal = profile.dailyStepGoal ?? healthSummary.stepGoal ?? todaySummary.stepGoal;
  const activeMinutes = firstPositive(workoutMinutes, healthSummary.activeMinutes, todaySummary.activeMinutes);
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
  const adaptivePlan = buildAdaptiveTodayPlan(profile, {
    steps,
    stepGoal,
    caloriesConsumed,
    caloriesBurned,
    workouts,
    foodLogs,
    macros
  });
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
    ...adaptivePlan,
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
  const directName = profile.fullName?.trim() || fullName?.trim();
  if (directName) {
    return directName;
  }

  const emailName = humanizeEmailName(profile.email || email);
  return emailName || "FitAI Member";
}

function humanizeEmailName(email?: string) {
  const handle = email?.split("@")[0]?.trim();
  if (!handle) {
    return undefined;
  }

  const cleaned = handle
    .replace(/[._-]+/g, " ")
    .replace(/\d+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) {
    return handle;
  }

  return cleaned
    .split(" ")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function firstPositive(...values: Array<number | null | undefined>) {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value) && value > 0) {
      return value;
    }
  }

  return 0;
}

function buildAdaptiveTodayPlan(
  profile: UserProfile,
  today: Pick<TodayData, "steps" | "stepGoal" | "caloriesConsumed" | "caloriesBurned" | "workouts" | "foodLogs" | "macros">
) {
  const dashboardFocus = profile.personalization?.dashboardFocus ?? getDashboardFocusFromGoal(profile.fitnessGoal);
  const barrier = profile.personalization?.biggestBarrier;
  const workoutType = profile.personalization?.preferredWorkoutType;
  const proteinRemaining = Math.max(0, Math.round(today.macros.protein.goal - today.macros.protein.current));
  const stepsRemaining = Math.max(0, today.stepGoal - today.steps);
  const hasWorkout = today.workouts.length > 0;
  const hasFood = today.foodLogs.length > 0;

  if (dashboardFocus === "muscle") {
    return {
      dashboardFocus,
      nextBestAction: hasWorkout ? "Refuel with protein" : `Start a ${workoutType === "home" ? "home" : "strength"} session`,
      coachLine:
        proteinRemaining > 0
          ? `You have about ${proteinRemaining}g protein left. FitAI will prioritize meals that support strength and recovery.`
          : "Your protein target is in a good place. Keep recovery steady after training."
    };
  }

  if (dashboardFocus === "performance") {
    return {
      dashboardFocus,
      nextBestAction: hasWorkout ? "Log recovery" : "Choose a cardio block",
      coachLine:
        stepsRemaining > 0
          ? `You are ${stepsRemaining.toLocaleString()} steps from today's movement anchor. Keep the pace comfortable.`
          : "Your movement base is covered. If you train again, keep it light and recovery-focused."
    };
  }

  if (dashboardFocus === "wellness") {
    return {
      dashboardFocus,
      nextBestAction: barrier === "recovery" ? "Take a recovery walk" : "Check hydration",
      coachLine: "Today is about consistency, sleep, hydration, and one small action you can repeat tomorrow."
    };
  }

  if (dashboardFocus === "fat_loss") {
    return {
      dashboardFocus,
      nextBestAction: hasFood ? "Balance dinner" : "Log your first meal",
      coachLine:
        barrier === "cravings" || profile.personalization?.mealTiming === "late_evening"
          ? "Evenings can get noisy. FitAI will keep dinner simple, high-protein, and satisfying."
          : "Your plan is built for a steady deficit, not punishment. Log meals and movement so the numbers stay honest."
    };
  }

  return {
    dashboardFocus,
    nextBestAction: hasFood || hasWorkout ? "Keep the streak steady" : "Log one healthy action",
    coachLine: "FitAI will balance food, steps, workouts, and recovery around the habits you can actually repeat."
  };
}

function getDashboardFocusFromGoal(goal?: UserProfile["fitnessGoal"]): DashboardFocus {
  if (goal === "lose_fat") {
    return "fat_loss";
  }

  if (goal === "build_muscle") {
    return "muscle";
  }

  if (goal === "improve_endurance") {
    return "performance";
  }

  return "balance";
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
