import type { TodayData } from "./TodayService";
import type { UserProfile } from "../data/profile";
import i18n from "../i18n";

export type CoachUserData = {
  profile: UserProfile;
  today: TodayData;
};

export function generateInsight(userData: CoachUserData) {
  const { today, profile } = userData;
  const personalization = profile.personalization;
  const proteinRemaining = Math.max(0, Math.round(today.macros.protein.goal - today.macros.protein.current));
  const carbsOver = Math.max(0, Math.round(today.macros.carbs.current - today.macros.carbs.goal));
  const stepsRemaining = Math.max(0, today.stepGoal - today.steps);
  const calorieGoal = profile.dailyCalorieGoal ?? today.caloriesConsumed + Math.max(today.netEnergy, 0);

  if (today.foodLogs.length === 0) {
    if (personalization?.experienceLevel === "beginner") {
      return "Start simple: log one meal today. Peefit will explain calories, protein, and macros as you go.";
    }

    return i18n.t("coach.noMeals", { defaultValue: "You haven't logged any meals yet today. Start by scanning a barcode or searching for food." });
  }

  if (proteinRemaining > 0) {
    if (personalization?.nutritionStyle === "quick_simple") {
      return `You need about ${proteinRemaining}g more protein. Keep it easy: eggs, Greek yogurt, tuna, tofu, beans, or a simple protein bowl.`;
    }

    return i18n.t("coach.proteinRemaining", { grams: proteinRemaining, defaultValue: "You need {{grams}}g more protein today. Try adding eggs, chicken, tofu, or Greek yogurt." });
  }

  if (carbsOver > 0) {
    return i18n.t("coach.carbsOver", { defaultValue: "You're over your carb goal. Consider a lower-carb dinner with lean protein and vegetables." });
  }

  if (stepsRemaining > 0) {
    if (personalization?.biggestBarrier === "time") {
      return `You need ${stepsRemaining.toLocaleString()} more steps. Split it into two short walks so it does not feel like one big task.`;
    }

    return i18n.t("coach.stepsRemaining", { steps: stepsRemaining.toLocaleString(), defaultValue: "You need {{steps}} more steps to hit your goal. A 15-minute walk could help." });
  }

  if (today.caloriesConsumed > calorieGoal) {
    return i18n.t("coach.caloriesOver", { defaultValue: "You're over your calorie goal. Consider lighter options for dinner and prioritize water." });
  }

  if (today.caloriesConsumed < calorieGoal * 0.75) {
    return i18n.t("coach.caloriesUnder", { defaultValue: "You're under your calorie goal. Make sure you're eating enough to fuel your day." });
  }

  if (personalization?.coachTone === "educational") {
    return "You are on track because your intake, movement, and recovery signals are lining up with your goal. Keep the pattern steady.";
  }

  return i18n.t("coach.onTrack", { defaultValue: "Great job. Your food, movement, and goal targets are lining up well today." });
}

export function getAdvice(userData: CoachUserData, query: string) {
  const normalized = query.toLowerCase();

  if (hasAny(normalized, ["eat", "meal", "dinner", "lunch", "breakfast", "food", "protein"])) {
    return handleMealSuggestion(userData);
  }

  if (hasAny(normalized, ["workout", "exercise", "train", "gym", "move", "steps"])) {
    return handleWorkoutAdvice(userData);
  }

  if (hasAny(normalized, ["how am i", "progress", "doing", "today", "track"])) {
    return buildProgressReview(userData);
  }

  if (hasAny(normalized, ["calorie", "calories", "deficit", "surplus"])) {
    return buildCalorieAdvice(userData);
  }

  return i18n.t("coach.defaultAdvice", {
    insight: generateInsight(userData),
    defaultValue: "{{insight}} Ask me about a meal, workout, calories, or your progress and I will tailor it to your profile."
  });
}

export function handleMealSuggestion(userData: CoachUserData) {
  const { profile, today } = userData;
  const calorieGoal = profile.dailyCalorieGoal ?? 2000;
  const caloriesRemaining = Math.max(0, calorieGoal - today.caloriesConsumed);
  const proteinRemaining = Math.max(0, Math.round(today.macros.protein.goal - today.macros.protein.current));
  const goal = profile.fitnessGoal;

  if (today.foodLogs.length === 0) {
    return i18n.t("coach.mealStart", { defaultValue: "Start with a simple high-protein meal: Greek yogurt with fruit, eggs with toast, or chicken/tofu with rice and vegetables." });
  }

  if (proteinRemaining > 25) {
    return i18n.t("coach.mealProtein", { grams: proteinRemaining, defaultValue: "Prioritize protein next. You have about {{grams}}g left, so try chicken, tuna, eggs, tofu, beans, or Greek yogurt." });
  }

  if (caloriesRemaining < 350 && goal === "lose_fat") {
    return i18n.t("coach.mealLightDinner", { defaultValue: "Keep dinner light: lean protein, a big salad or vegetables, and water. Avoid calorie-dense snacks tonight." });
  }

  if (caloriesRemaining > 650 && goal === "build_muscle") {
    return i18n.t("coach.mealMuscleFuel", { defaultValue: "You still have room to fuel muscle growth. Try rice or potatoes with lean protein plus a healthy fat like avocado or olive oil." });
  }

  return i18n.t("coach.mealBalanced", { calories: caloriesRemaining, defaultValue: "You have about {{calories}} calories left. Choose a balanced plate with protein, colorful vegetables, and a carb portion that fits your goal." });
}

export function handleWorkoutAdvice(userData: CoachUserData) {
  const { profile, today } = userData;
  const stepsRemaining = Math.max(0, today.stepGoal - today.steps);
  const preferredWorkoutType = profile.personalization?.preferredWorkoutType;

  if (today.workouts.length > 0) {
    return i18n.t("coach.workoutAlreadyTrained", { defaultValue: "You already trained today. Keep recovery strong with hydration, protein, and light movement if you feel stiff." });
  }

  if (profile.fitnessGoal === "build_muscle") {
    if (preferredWorkoutType === "home") {
      return "Choose a home strength session today: push-ups or incline presses, rows, squats, hinges, and core. Keep the sets controlled.";
    }

    return i18n.t("coach.workoutBuildMuscle", { defaultValue: "Pick a strength session today: 4-6 compound exercises, 3 sets each, controlled reps, and 60-90 seconds of rest." });
  }

  if (profile.fitnessGoal === "improve_endurance") {
    return i18n.t("coach.workoutEndurance", { defaultValue: "Choose a steady cardio session or intervals. If you are tired, a brisk 20-minute walk still protects the habit." });
  }

  if (profile.fitnessGoal === "lose_fat") {
    return stepsRemaining > 0
      ? i18n.t("coach.workoutFatLossSteps", { steps: stepsRemaining.toLocaleString(), defaultValue: "A brisk walk is useful today. You need {{steps}} more steps, then add a short circuit if energy feels good." })
      : i18n.t("coach.workoutFatLossGoalMet", { defaultValue: "You hit your step goal. A short full-body circuit can help, but recovery is also a win." });
  }

  return i18n.t("coach.workoutMaintenance", { defaultValue: "For maintenance, choose the workout you can repeat consistently: 20-30 minutes of strength, cardio, or mobility." });
}

function buildProgressReview(userData: CoachUserData) {
  const { today } = userData;
  const stepPercent = Math.round((today.steps / Math.max(today.stepGoal, 1)) * 100);
  const proteinPercent = Math.round((today.macros.protein.current / Math.max(today.macros.protein.goal, 1)) * 100);

  return i18n.t("coach.progressReview", {
    stepPercent,
    proteinPercent,
    insight: generateInsight(userData),
    defaultValue: "Today you are at {{stepPercent}}% of your step goal and {{proteinPercent}}% of your protein target. {{insight}}"
  });
}

function buildCalorieAdvice(userData: CoachUserData) {
  const { profile, today } = userData;
  const calorieGoal = profile.dailyCalorieGoal ?? 2000;
  const remaining = calorieGoal - today.caloriesConsumed;

  if (remaining < -100) {
    return i18n.t("coach.calorieAbove", { defaultValue: "You are above your calorie target. Keep the next meal lighter, focus on protein and vegetables, and avoid making it a punishment." });
  }

  if (remaining > 600) {
    return i18n.t("coach.calorieUnder", { defaultValue: "You are well under your calorie target. Add a balanced meal so your energy and recovery do not suffer." });
  }

  return i18n.t("coach.calorieRemaining", { calories: Math.max(0, remaining), defaultValue: "You have about {{calories}} calories left today. Keep the next meal balanced and aligned with your goal." });
}

function hasAny(value: string, terms: string[]) {
  return terms.some((term) => value.includes(term));
}
