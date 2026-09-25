import type { FoodLog, MealType } from "./foodLogsRepository";

export const dailyNutritionTargets = {
  calories: 2200,
  proteinG: 150,
  carbsG: 200,
  fatG: 65
};

export type NutritionSummary = {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  loggedMeals: number;
  mealBreakdown: Array<{
    mealType: MealType;
    calories: number;
    itemCount: number;
    proteinG: number;
  }>;
  insight: string;
};

const mealOrder: MealType[] = ["Breakfast", "Lunch", "Dinner", "Snack"];

export function analyzeFoodLogs(logs: FoodLog[]): NutritionSummary {
  const totals = logs.reduce(
    (summary, log) => ({
      calories: summary.calories + log.calories,
      proteinG: summary.proteinG + log.proteinG,
      carbsG: summary.carbsG + log.carbsG,
      fatG: summary.fatG + log.fatG
    }),
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
  );

  const mealBreakdown = mealOrder.map((mealType) => {
    const mealLogs = logs.filter((log) => log.mealType === mealType);

    return {
      mealType,
      calories: mealLogs.reduce((total, log) => total + log.calories, 0),
      itemCount: mealLogs.length,
      proteinG: round(mealLogs.reduce((total, log) => total + log.proteinG, 0))
    };
  });

  return {
    calories: Math.round(totals.calories),
    proteinG: round(totals.proteinG),
    carbsG: round(totals.carbsG),
    fatG: round(totals.fatG),
    loggedMeals: mealBreakdown.filter((meal) => meal.itemCount > 0).length,
    mealBreakdown,
    insight: buildNutritionInsight(totals)
  };
}

function buildNutritionInsight(summary: Pick<NutritionSummary, "calories" | "proteinG" | "carbsG" | "fatG">) {
  if (summary.calories === 0) {
    return "Log a meal or scan a packaged food to unlock today's nutrition analysis.";
  }

  if (summary.proteinG < dailyNutritionTargets.proteinG * 0.45) {
    return "Protein is the biggest opportunity today. Add a lean protein source at your next meal.";
  }

  if (summary.calories > dailyNutritionTargets.calories) {
    return "Calories are above the default target. Keep the next choice lighter and focus on water, fiber, and protein.";
  }

  if (summary.fatG > dailyNutritionTargets.fatG) {
    return "Fat is trending high today. Balance the rest of the day with leaner protein and vegetables.";
  }

  return "Your nutrition balance is on track. Keep logging meals so Peefit can keep the analysis accurate.";
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}
