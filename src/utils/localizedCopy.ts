import type { TFunction } from "i18next";

import type { TodayData } from "../services/TodayService";
import { formatLocalizedNumber } from "./localeFormat";

const quoteKeys = [
  "today.quotes.badWorkout",
  "today.quotes.consistency",
  "today.quotes.limit",
  "today.quotes.fuel",
  "today.quotes.smallSteps",
  "today.quotes.progress",
  "today.quotes.futureSelf",
  "today.quotes.stopDone"
];

export function getMotivationalQuoteKey(index: number) {
  return quoteKeys[index % quoteKeys.length];
}

export function getMotivationalQuoteCount() {
  return quoteKeys.length;
}

export function generateLocalizedDailyInsight(t: TFunction, today?: TodayData) {
  if (!today) {
    return t("today.loadingInsight", { defaultValue: "Loading your daily recommendation." });
  }

  const proteinRemaining = Math.max(0, Math.round(today.macros.protein.goal - today.macros.protein.current));
  const stepRemaining = Math.max(0, today.stepGoal - today.steps);
  const calorieGoal = today.caloriesConsumed > 0 ? today.caloriesConsumed - today.netEnergy : undefined;

  if (proteinRemaining >= 25) {
    return t("today.insights.proteinRemaining", {
      grams: proteinRemaining,
      defaultValue: "You need {{grams}}g more protein today. Add a lean meal or Greek yogurt snack."
    });
  }

  if (stepRemaining >= 2500) {
    return t("today.insights.stepsRemaining", {
      steps: formatLocalizedNumber(stepRemaining),
      defaultValue: "{{steps}} steps left. A 20-minute walk would pull today back on track."
    });
  }

  if (today.netEnergyStatus === "surplus") {
    return t("today.insights.surplus", {
      defaultValue: "You are in a calorie surplus today. Keep dinner lighter or add an easy walk."
    });
  }

  if (today.netEnergyStatus === "deficit" && today.activeMinutes >= 30) {
    return t("today.insights.activeDeficit", {
      defaultValue: "Solid deficit with activity logged. Prioritize protein and hydration for recovery."
    });
  }

  if (today.workouts.length === 0 && today.steps >= today.stepGoal * 0.75) {
    return t("today.insights.movementStrong", {
      defaultValue: "Movement is strong today. Add a short strength session if you have energy."
    });
  }

  if (calorieGoal && today.caloriesConsumed < calorieGoal * 0.5) {
    return t("today.insights.underFueled", {
      defaultValue: "You are under-fueled so far. Plan a balanced meal with protein, carbs, and healthy fats."
    });
  }

  return t("today.insights.onTrack", {
    defaultValue: "Great job. You are on track today. Keep meals steady and finish with intentional movement."
  });
}
