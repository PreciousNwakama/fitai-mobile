import type { User } from "@supabase/supabase-js";

import { supabase } from "../lib/supabase";

export type Gender = "male" | "female" | "other";
export type FitnessGoalId = "lose_fat" | "build_muscle" | "maintain" | "improve_endurance";
export type ActivityLevelId = "sedentary" | "lightly_active" | "moderately_active" | "very_active" | "extra_active";
export type Units = "metric" | "imperial";

export type FitnessGoalLabel = "Lose Fat" | "Build Muscle" | "Maintain" | "Improve Endurance";
export type ActivityLevelLabel = "Sedentary" | "Lightly Active" | "Moderately Active" | "Very Active" | "Extra Active";

export type OnboardingProfileInput = {
  fullName: string;
  age: number;
  gender: Gender;
  heightCm: number;
  weightKg: number;
  fitnessGoal: FitnessGoalId;
  activityLevel: ActivityLevelId;
};

export type PersonalInfoDraftInput = Pick<OnboardingProfileInput, "fullName" | "age" | "gender" | "heightCm" | "weightKg">;
export type GoalDraftInput = PersonalInfoDraftInput & Pick<OnboardingProfileInput, "fitnessGoal">;

export type ProfileTargets = {
  bmr: number;
  tdee: number;
  dailyCalorieGoal: number;
  dailyProteinGoal: number;
  dailyCarbsGoal: number;
  dailyFatGoal: number;
  dailyStepGoal: number;
  dailyWaterGoal: number;
};

export type ProfileRecord = OnboardingProfileInput &
  ProfileTargets & {
    id?: string;
    email?: string;
    goal: FitnessGoalLabel;
    activityLabel: ActivityLevelLabel;
    avatarUrl?: string;
    dietPreference?: string;
    units: Units;
    onboardingCompleted: boolean;
    onboardingSkipped: boolean;
  };

type ProfileRow = {
  id: string;
  email: string | null;
  full_name: string;
  age: number;
  gender: Gender;
  height_cm: number;
  weight_kg: number;
  fitness_goal: FitnessGoalId;
  activity_level: ActivityLevelId;
  daily_calorie_goal: number;
  daily_protein_goal: number | null;
  daily_carbs_goal: number | null;
  daily_fat_goal: number | null;
  daily_step_goal: number | null;
  daily_water_goal: number | null;
  diet_preference: string | null;
  units: Units | null;
  onboarding_completed: boolean;
  onboarding_skipped: boolean;
  avatar_url: string | null;
};

export async function createProfile(user: User, data: OnboardingProfileInput) {
  return upsertProfile(user, data, true);
}

export async function updateProfile(user: User, data: OnboardingProfileInput) {
  return upsertProfile(user, data, true);
}

export async function savePersonalInfoDraft(user: User, data: PersonalInfoDraftInput) {
  const draft: OnboardingProfileInput = {
    ...data,
    fitnessGoal: "maintain",
    activityLevel: "sedentary"
  };

  if (!supabase) {
    return mapInputToProfile(draft, user.email ?? undefined, false);
  }

  const targets = calculateTargets(draft);
  const { error } = await supabase.from("profiles").upsert({
    id: user.id,
    email: user.email ?? null,
    full_name: data.fullName.trim(),
    age: data.age,
    gender: data.gender,
    height_cm: data.heightCm,
    weight_kg: data.weightKg,
    goal: getGoalLabel(draft.fitnessGoal),
    fitness_goal: draft.fitnessGoal,
    activity_level: draft.activityLevel,
    daily_calorie_goal: targets.dailyCalorieGoal,
    daily_protein_goal: targets.dailyProteinGoal,
    daily_carbs_goal: targets.dailyCarbsGoal,
    daily_fat_goal: targets.dailyFatGoal,
    daily_step_goal: targets.dailyStepGoal,
    daily_water_goal: targets.dailyWaterGoal,
    units: "metric",
    onboarding_completed: false,
    onboarding_skipped: false,
    onboarding_step: 2,
    updated_at: new Date().toISOString()
  });

  if (error) {
    throw error;
  }

  return mapInputToProfile(draft, user.email ?? undefined, false);
}

export async function saveGoalDraft(user: User, data: GoalDraftInput) {
  const draft: OnboardingProfileInput = {
    ...data,
    activityLevel: "sedentary"
  };

  if (!supabase) {
    return mapInputToProfile(draft, user.email ?? undefined, false);
  }

  const targets = calculateTargets(draft);
  const { error } = await supabase.from("profiles").upsert({
    id: user.id,
    email: user.email ?? null,
    full_name: data.fullName.trim(),
    age: data.age,
    gender: data.gender,
    height_cm: data.heightCm,
    weight_kg: data.weightKg,
    goal: getGoalLabel(data.fitnessGoal),
    fitness_goal: data.fitnessGoal,
    activity_level: draft.activityLevel,
    daily_calorie_goal: targets.dailyCalorieGoal,
    daily_protein_goal: targets.dailyProteinGoal,
    daily_carbs_goal: targets.dailyCarbsGoal,
    daily_fat_goal: targets.dailyFatGoal,
    daily_step_goal: targets.dailyStepGoal,
    daily_water_goal: targets.dailyWaterGoal,
    units: "metric",
    onboarding_completed: false,
    onboarding_skipped: false,
    onboarding_step: 3,
    updated_at: new Date().toISOString()
  });

  if (error) {
    throw error;
  }

  return mapInputToProfile(draft, user.email ?? undefined, false);
}

export async function getProfile(userId: string) {
  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle<ProfileRow>();

  if (error) {
    throw error;
  }

  return data ? mapRowToProfile(data) : null;
}

export function calculateTargets(data: OnboardingProfileInput): ProfileTargets {
  const bmr = calculateBmr(data);
  const tdee = bmr * activityMultipliers[data.activityLevel];
  const dailyCalorieGoal = Math.round(adjustCaloriesForGoal(tdee, data.fitnessGoal));
  const dailyProteinGoal = roundToTenth(data.weightKg * 1.8);
  const dailyFatGoal = roundToTenth(data.weightKg * 0.8);
  const remainingCalories = dailyCalorieGoal - dailyProteinGoal * 4 - dailyFatGoal * 9;
  const dailyCarbsGoal = roundToTenth(Math.max(remainingCalories / 4, 80));

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    dailyCalorieGoal,
    dailyProteinGoal,
    dailyCarbsGoal,
    dailyFatGoal,
    dailyStepGoal: 10000,
    dailyWaterGoal: data.weightKg >= 80 ? 3 : 2.5
  };
}

export function getGoalLabel(goal: FitnessGoalId): FitnessGoalLabel {
  return goalLabels[goal];
}

export function getActivityLabel(activityLevel: ActivityLevelId): ActivityLevelLabel {
  return activityLabels[activityLevel];
}

async function upsertProfile(user: User, data: OnboardingProfileInput, onboardingCompleted: boolean) {
  if (!supabase) {
    return mapInputToProfile(data, user.email ?? undefined, onboardingCompleted);
  }

  const targets = calculateTargets(data);
  const { error } = await supabase.from("profiles").upsert({
    id: user.id,
    email: user.email ?? null,
    full_name: data.fullName.trim(),
    age: data.age,
    gender: data.gender,
    height_cm: data.heightCm,
    weight_kg: data.weightKg,
    goal: getGoalLabel(data.fitnessGoal),
    fitness_goal: data.fitnessGoal,
    activity_level: data.activityLevel,
    daily_calorie_goal: targets.dailyCalorieGoal,
    daily_protein_goal: targets.dailyProteinGoal,
    daily_carbs_goal: targets.dailyCarbsGoal,
    daily_fat_goal: targets.dailyFatGoal,
    daily_step_goal: targets.dailyStepGoal,
    daily_water_goal: targets.dailyWaterGoal,
    units: "metric",
    onboarding_completed: onboardingCompleted,
    onboarding_skipped: false,
    onboarding_step: onboardingCompleted ? 4 : 2,
    updated_at: new Date().toISOString()
  });

  if (error) {
    throw error;
  }

  return mapInputToProfile(data, user.email ?? undefined, onboardingCompleted);
}

function mapRowToProfile(row: ProfileRow): ProfileRecord {
  const input = {
    fullName: row.full_name,
    age: row.age,
    gender: row.gender,
    heightCm: Number(row.height_cm),
    weightKg: Number(row.weight_kg),
    fitnessGoal: row.fitness_goal,
    activityLevel: row.activity_level
  };
  const targets = calculateTargets(input);

  return {
    id: row.id,
    email: row.email ?? undefined,
    ...input,
    goal: getGoalLabel(row.fitness_goal),
    activityLabel: getActivityLabel(row.activity_level),
    avatarUrl: row.avatar_url ?? undefined,
    dailyCalorieGoal: row.daily_calorie_goal ?? targets.dailyCalorieGoal,
    dailyProteinGoal: Number(row.daily_protein_goal ?? targets.dailyProteinGoal),
    dailyCarbsGoal: Number(row.daily_carbs_goal ?? targets.dailyCarbsGoal),
    dailyFatGoal: Number(row.daily_fat_goal ?? targets.dailyFatGoal),
    dailyStepGoal: row.daily_step_goal ?? targets.dailyStepGoal,
    dailyWaterGoal: Number(row.daily_water_goal ?? targets.dailyWaterGoal),
    bmr: targets.bmr,
    tdee: targets.tdee,
    dietPreference: row.diet_preference ?? undefined,
    units: row.units ?? "metric",
    onboardingCompleted: row.onboarding_completed,
    onboardingSkipped: row.onboarding_skipped
  };
}

function mapInputToProfile(data: OnboardingProfileInput, email: string | undefined, onboardingCompleted: boolean): ProfileRecord {
  const targets = calculateTargets(data);

  return {
    ...data,
    email,
    ...targets,
    goal: getGoalLabel(data.fitnessGoal),
    activityLabel: getActivityLabel(data.activityLevel),
    units: "metric",
    onboardingCompleted,
    onboardingSkipped: false
  };
}

function calculateBmr(data: OnboardingProfileInput) {
  const base = 10 * data.weightKg + 6.25 * data.heightCm - 5 * data.age;

  if (data.gender === "male") {
    return base + 5;
  }

  if (data.gender === "female") {
    return base - 161;
  }

  return base - 78;
}

function adjustCaloriesForGoal(tdee: number, goal: FitnessGoalId) {
  if (goal === "lose_fat") {
    return tdee - 500;
  }

  if (goal === "build_muscle") {
    return tdee + 500;
  }

  return tdee;
}

function roundToTenth(value: number) {
  return Math.round(value * 10) / 10;
}

const activityMultipliers: Record<ActivityLevelId, number> = {
  sedentary: 1.2,
  lightly_active: 1.375,
  moderately_active: 1.55,
  very_active: 1.725,
  extra_active: 1.9
};

const goalLabels: Record<FitnessGoalId, FitnessGoalLabel> = {
  lose_fat: "Lose Fat",
  build_muscle: "Build Muscle",
  maintain: "Maintain",
  improve_endurance: "Improve Endurance"
};

const activityLabels: Record<ActivityLevelId, ActivityLevelLabel> = {
  sedentary: "Sedentary",
  lightly_active: "Lightly Active",
  moderately_active: "Moderately Active",
  very_active: "Very Active",
  extra_active: "Extra Active"
};
