import { useCallback, useEffect, useState } from "react";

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
  user: { name: string; avatar: string };
  steps: { current: number; goal: number; percentage: number };
  weight: { current: number; goal: number; weeksLeft: number; streak: number; habitDays: boolean[] };
  metrics: { calories: number; distance: number; activeMinutes: number };
  netEnergy: { consumed: number; burned: number; netEnergy: number; status: "surplus" | "deficit" | "balanced" };
  activities: TodayActivity[];
  aiInsight: string;
};

const DAY_VARIANTS: Array<Pick<TodayData, "steps" | "metrics" | "netEnergy" | "activities">> = [
  {
    steps: { current: 7124, goal: 10000, percentage: 71.24 },
    metrics: { calories: 286, distance: 4.8, activeMinutes: 48 },
    netEnergy: { consumed: 1540, burned: 462, netEnergy: 298, status: "surplus" },
    activities: [{ id: "variant-meal-1", type: "meal", title: "Greek Yogurt Bowl", time: "8:10 AM", calories: 320 }, { id: "variant-workout-1", type: "workout", title: "Strength Circuit", time: "6:30 PM", duration: "28 min" }, { id: "variant-meal-1b", type: "meal", title: "Berry Smoothie", time: "3:15 PM", calories: 280 }]
  },
  {
    steps: { current: 9638, goal: 10000, percentage: 96.38 },
    metrics: { calories: 421, distance: 7.4, activeMinutes: 78 },
    netEnergy: { consumed: 1920, burned: 530, netEnergy: 390, status: "surplus" },
    activities: [{ id: "variant-meal-2", type: "meal", title: "Salmon & Rice", time: "1:05 PM", calories: 610 }, { id: "variant-workout-2", type: "workout", title: "Cardio Blast", time: "7:15 AM", duration: "28 min" }, { id: "variant-workout-2b", type: "workout", title: "Evening Walk", time: "8:20 PM", duration: "22 min" }]
  },
  {
    steps: { current: 5480, goal: 10000, percentage: 54.8 },
    metrics: { calories: 219, distance: 3.7, activeMinutes: 35 },
    netEnergy: { consumed: 1450, burned: 370, netEnergy: 210, status: "surplus" },
    activities: [{ id: "variant-meal-3", type: "meal", title: "Avocado Toast", time: "9:20 AM", calories: 380 }, { id: "variant-workout-3", type: "workout", title: "Mobility Flow", time: "5:40 PM", duration: "18 min" }]
  }
];

const MOCK_TODAY: TodayData = {
  user: { name: "Obinna", avatar: "https://i.pravatar.cc/160?img=12" },
  steps: { current: 8432, goal: 10000, percentage: 84.32 },
  weight: { current: 111, goal: 90, weeksLeft: 21, streak: 3, habitDays: [false, false, true, true, true, false, false] },
  metrics: { calories: 337, distance: 6.2, activeMinutes: 65 },
  netEnergy: { consumed: 1680, burned: 394, netEnergy: 437, status: "surplus" },
  activities: [
    { id: "1", type: "meal", title: "Chicken Salad", time: "12:30 PM", calories: 450, image: "https://images.unsplash.com/photo-1546793665-c74683f339c1?w=320&q=80" },
    { id: "2", type: "workout", title: "Morning Run", time: "7:00 AM", duration: "32 min" },
    { id: "3", type: "meal", title: "Berry Smoothie", time: "9:45 AM", calories: 280, image: "https://images.unsplash.com/photo-1553530666-ba11a7da3888?w=320&q=80" },
    { id: "4", type: "workout", title: "Evening Walk", time: "5:30 PM", duration: "24 min" }
  ],
  aiInsight: "Great start, Obinna! You're on track to hit your step goal. Keep your momentum going with a short walk this afternoon."
};

export function useTodayData() {
  const [data, setData] = useState<TodayData | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    await new Promise<void>((resolve) => setTimeout(resolve, 450));
    setData({ ...MOCK_TODAY, activities: [...MOCK_TODAY.activities] });
    setLoading(false);
  }, []);

  const getDataForDate = useCallback((date: Date): TodayData => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const selected = new Date(date);
    selected.setHours(0, 0, 0, 0);
    const offset = Math.round((selected.getTime() - today.getTime()) / 86400000);
    if (offset === 0) return { ...MOCK_TODAY, activities: [...MOCK_TODAY.activities] };
    const variant = DAY_VARIANTS[Math.abs(offset) % DAY_VARIANTS.length];
    return { ...MOCK_TODAY, ...variant, activities: [...variant.activities] };
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { data, loading, refresh, getDataForDate };
}
