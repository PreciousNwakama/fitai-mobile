import { useCallback, useEffect, useMemo, useState } from "react";

export type Macro = { current: number; goal: number };
export type MealName = "Breakfast" | "Lunch" | "Dinner" | "Snacks";
export type FuelData = {
  calories: { consumed: number; goal: number; left: number; percentage: number };
  macros: { protein: Macro; carbs: Macro; fat: Macro };
  date: string;
  water: { current: number; goal: number };
  meals: Record<MealName, string[]>;
  aiMessage: string;
};

const BASE_DATE = new Date(2026, 7, 23);
const MOCK_DATA: FuelData = {
  calories: { consumed: 320, goal: 2200, left: 1880, percentage: 85 },
  macros: { protein: { current: 22, goal: 150 }, carbs: { current: 34, goal: 220 }, fat: { current: 12, goal: 70 } },
  date: "Today, Aug 23",
  water: { current: 0.3, goal: 2.5 },
  meals: { Breakfast: [], Lunch: [], Dinner: [], Snacks: [] },
  aiMessage: "Small choices add up. You're doing great on your protein intake today!"
};

function formatDate(date: Date) {
  const isToday = date.getTime() === BASE_DATE.getTime();
  return `${isToday ? "Today" : date.toLocaleDateString("en-US", { weekday: "short" })}, ${date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
}

export function useFuelData() {
  const [selectedDate, setSelectedDate] = useState(BASE_DATE);
  const [data, setData] = useState<FuelData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (date: Date) => {
    setLoading(true);
    await new Promise<void>((resolve) => setTimeout(resolve, 350));
    setData({ ...MOCK_DATA, date: formatDate(date), water: { ...MOCK_DATA.water }, meals: { ...MOCK_DATA.meals } });
    setLoading(false);
  }, []);

  useEffect(() => { void load(selectedDate); }, [load, selectedDate]);

  const setDate = useCallback((date: Date) => {
    const normalized = new Date(date);
    normalized.setHours(BASE_DATE.getHours(), BASE_DATE.getMinutes(), 0, 0);
    setSelectedDate(normalized);
  }, []);

  const refresh = useCallback(async () => { await load(selectedDate); }, [load, selectedDate]);
  const dateLabel = useMemo(() => data?.date ?? formatDate(selectedDate), [data?.date, selectedDate]);

  return { data, loading, selectedDate, dateLabel, setDate, refresh };
}

