import type { ActivityLevelId, UserProfile } from "./profile";

export type BodyReport = {
  isComplete: boolean;
  bmi?: number;
  bmiCategory?: string;
  bmr?: number;
  tdee?: number;
  healthyWeightMinKg?: number;
  healthyWeightMaxKg?: number;
  insight: string;
};

const activityMultipliers: Record<ActivityLevelId, number> = {
  sedentary: 1.2,
  lightly_active: 1.375,
  moderately_active: 1.55,
  very_active: 1.725,
  extra_active: 1.9
};

export function buildBodyReport(profile: UserProfile): BodyReport {
  const hasRequiredFields = Boolean(profile.age && profile.gender && profile.heightCm && profile.weightKg);

  if (!hasRequiredFields) {
    return {
      isComplete: false,
      insight: "Add age, gender, height, and weight in Profile to generate a body report."
    };
  }

  const heightM = (profile.heightCm as number) / 100;
  const weightKg = profile.weightKg as number;
  const age = profile.age as number;
  const bmi = round(weightKg / (heightM * heightM));
  const bmr = Math.round(calculateBmr(profile.gender as string, weightKg, profile.heightCm as number, age));
  const multiplier = profile.activityLevel ? activityMultipliers[profile.activityLevel] : 1.2;
  const tdee = Math.round(bmr * multiplier);
  const healthyWeightMinKg = round(18.5 * heightM * heightM);
  const healthyWeightMaxKg = round(24.9 * heightM * heightM);

  return {
    isComplete: true,
    bmi,
    bmiCategory: getBmiCategory(bmi),
    bmr,
    tdee,
    healthyWeightMinKg,
    healthyWeightMaxKg,
    insight: buildBodyInsight(profile.goal, bmi, tdee)
  };
}

function calculateBmr(gender: string, weightKg: number, heightCm: number, age: number) {
  const normalizedGender = gender.toLowerCase();
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;

  if (normalizedGender.includes("female") || normalizedGender.includes("woman")) {
    return base - 161;
  }

  return base + 5;
}

function getBmiCategory(bmi: number) {
  if (bmi < 18.5) {
    return "Below standard range";
  }

  if (bmi < 25) {
    return "Standard range";
  }

  if (bmi < 30) {
    return "Above standard range";
  }

  return "High range";
}

function buildBodyInsight(goal: UserProfile["goal"], bmi: number, tdee: number) {
  if (goal === "Lose Fat") {
    return `A gentle calorie target below your estimated ${tdee} kcal maintenance can support fat loss. Keep protein high and adjust gradually.`;
  }

  if (goal === "Build Muscle") {
    return `Your estimated maintenance is ${tdee} kcal. For muscle gain, pair progressive training with enough protein and a small calorie surplus.`;
  }

  if (goal === "Improve Endurance") {
    return `Your estimated maintenance is ${tdee} kcal. Endurance progress usually needs consistent carbs, hydration, and recovery.`;
  }

  if (bmi >= 25) {
    return "Use this as a general wellness snapshot, not a diagnosis. Focus on consistent habits, sleep, movement, and nutrient-dense meals.";
  }

  return "Your body report is a general planning guide. Keep tracking trends rather than reacting to one number.";
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}
