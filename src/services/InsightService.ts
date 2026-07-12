import type { TodayData } from "./TodayService";

type InsightInput = Omit<TodayData, "insight">;

export function generateDailyInsight(today: InsightInput) {
  const proteinRemaining = Math.max(0, Math.round(today.macros.protein.goal - today.macros.protein.current));
  const stepRemaining = Math.max(0, today.stepGoal - today.steps);
  const calorieGoal = today.caloriesConsumed > 0 ? today.caloriesConsumed - today.netEnergy : undefined;

  if (proteinRemaining >= 25) {
    return `You need ${proteinRemaining}g more protein today. Add a lean meal or Greek yogurt snack.`;
  }

  if (stepRemaining >= 2500) {
    return `${stepRemaining.toLocaleString()} steps left. A 20-minute walk would pull today back on track.`;
  }

  if (today.netEnergyStatus === "surplus") {
    return "You are in a calorie surplus today. Keep dinner lighter or add an easy walk.";
  }

  if (today.netEnergyStatus === "deficit" && today.activeMinutes >= 30) {
    return "Solid deficit with activity logged. Prioritize protein and hydration for recovery.";
  }

  if (today.workouts.length === 0 && today.steps >= today.stepGoal * 0.75) {
    return "Movement is strong today. Add a short strength session if you have energy.";
  }

  if (calorieGoal && today.caloriesConsumed < calorieGoal * 0.5) {
    return "You are under-fueled so far. Plan a balanced meal with protein, carbs, and healthy fats.";
  }

  return "Great job. You are on track today. Keep meals steady and finish with intentional movement.";
}
