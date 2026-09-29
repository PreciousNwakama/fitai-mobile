import { useCallback, useEffect, useRef, useState } from "react";

import { useAuth } from "../../../data/auth";
import { useProfile, type UserProfile } from "../../../data/profile";
import { addFoodLogsChangedListener } from "../../../services/AppEvents";
import { loadTodayData, type TodayData as ServiceTodayData } from "../../../services/TodayService";

export type TodayActivity = {
  id: string;
  type: "meal" | "workout";
  title: string;
  time: string;
  calories?: number;
  duration?: string;
  image?: string;
};

export type TodayData = {
  user: { name: string; avatar?: string };
  steps: { current: number; goal: number; percentage: number };
  weight: { current: number; goal: number; weeksLeft: number; streak: number; habitDays: boolean[] };
  metrics: { calories: number; distance: number; activeMinutes: number };
  netEnergy: { consumed: number; burned: number; netEnergy: number; status: "surplus" | "deficit" | "balanced" };
  activities: TodayActivity[];
  aiInsight: string;
};

/** Loads the dashboard from the same Supabase-backed services used by Fuel and Move. */
export function useTodayData(selectedDate: Date = new Date()) {
  const { user } = useAuth();
  const { profile } = useProfile();
  const [data, setData] = useState<TodayData | null>(null);
  const hasData = useRef(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();

  const refresh = useCallback(async () => {
    if (!hasData.current) setLoading(true);
    setError(undefined);

    try {
      const next = await loadTodayData({
        userId: user?.id,
        email: user?.email ?? profile.email,
        fullName: profile.fullName,
        profile,
        now: selectedDate
      });
      setData(mapServiceData(next, profile));
      hasData.current = true;
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load your dashboard.");
      if (!hasData.current) setData(null);
    } finally {
      setLoading(false);
    }
  }, [profile, selectedDate, user?.email, user?.id]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const subscription = addFoodLogsChangedListener((payload) => {
      if (!payload?.date || isSameCalendarDay(new Date(payload.date), selectedDate)) {
        void refresh();
      }
    });

    return () => subscription.remove();
  }, [refresh, selectedDate]);

  return {
    data,
    loading,
    error,
    refresh,
    // Kept for compatibility with existing callers; the hook now loads the
    // selected date instead of generating local mock-day variants.
    getDataForDate: useCallback(() => data, [data])
  };
}

function mapServiceData(source: ServiceTodayData, profile: UserProfile): TodayData {
  const percentage = source.stepGoal > 0 ? Math.min(100, Math.round((source.steps / source.stepGoal) * 10000) / 100) : 0;
  const activities: TodayActivity[] = [
    ...source.foodLogs.map((food) => ({
      id: `food-${food.id}`,
      type: "meal" as const,
      title: food.foodName,
      time: formatTime(food.loggedAt),
      calories: food.calories,
      image: food.imageUrl
    })),
    ...source.workouts.map((workout) => ({
      id: `workout-${workout.id}`,
      type: "workout" as const,
      title: workout.routineTitle,
      time: formatTime(workout.completedAt),
      duration: workout.durationMinutes ? `${workout.durationMinutes} min` : undefined
    }))
  ].sort((first, second) => first.time.localeCompare(second.time));

  const currentWeight = Number(profile.weightKg ?? 0);
  const goalWeight = Number(profile.personalization?.targetWeightKg ?? currentWeight);
  const weeksLeft = currentWeight > goalWeight && goalWeight > 0 ? Math.max(1, Math.ceil((currentWeight - goalWeight) / 0.5)) : 0;

  return {
    user: { name: source.profileName, avatar: profile.avatarUrl },
    steps: { current: source.steps, goal: source.stepGoal, percentage },
    weight: {
      current: currentWeight,
      goal: goalWeight,
      weeksLeft,
      streak: 0,
      habitDays: [false, false, false, false, false, false, false]
    },
    metrics: {
      calories: source.caloriesBurned,
      distance: source.distanceKm,
      activeMinutes: source.activeMinutes
    },
    netEnergy: {
      consumed: source.caloriesConsumed,
      burned: source.caloriesBurned,
      netEnergy: source.netEnergy,
      status: source.netEnergyStatus
    },
    activities,
    aiInsight: source.insight
  };
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

function isSameCalendarDay(first: Date, second: Date) {
  if (Number.isNaN(first.getTime())) return false;
  return first.getFullYear() === second.getFullYear() && first.getMonth() === second.getMonth() && first.getDate() === second.getDate();
}
