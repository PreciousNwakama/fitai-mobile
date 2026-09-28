import type { User } from "@supabase/supabase-js";

import { supabase } from "../lib/supabase";

export type Gender = "male" | "female" | "other";
export type FitnessGoalId = "lose_fat" | "build_muscle" | "maintain" | "improve_endurance";
export type ActivityLevelId = "sedentary" | "lightly_active" | "moderately_active" | "very_active" | "extra_active";
export type Units = "metric" | "imperial";
export type ExperienceLevel = "beginner" | "intermediate" | "advanced";
export type MotivationStyle = "gentle" | "direct" | "data_driven";
export type BiggestBarrier = "time" | "cravings" | "motivation" | "knowledge" | "consistency" | "recovery";
export type PreferredWorkoutType = "home" | "gym" | "studio" | "outdoor" | "mixed";
export type NutritionStyle = "balanced" | "high_protein" | "plant_forward" | "quick_simple" | "flexible";
export type ReminderPreference = "gentle" | "structured" | "minimal";
export type CoachTone = "encouraging" | "direct" | "educational";
export type DashboardFocus = "fat_loss" | "muscle" | "wellness" | "performance" | "balance";

export type FitnessGoalLabel = "Lose Fat" | "Build Muscle" | "Maintain" | "Improve Endurance";
export type ActivityLevelLabel = "Sedentary" | "Lightly Active" | "Moderately Active" | "Very Active" | "Extra Active";

export type PersonalizationProfile = {
  primaryGoal: FitnessGoalId;
  experienceLevel: ExperienceLevel;
  motivationStyle: MotivationStyle;
  biggestBarrier: BiggestBarrier;
  biggestBarriers?: BiggestBarrier[];
  preferredWorkoutType: PreferredWorkoutType;
  preferredWorkoutTypes?: PreferredWorkoutType[];
  nutritionStyle: NutritionStyle;
  nutritionStyles?: NutritionStyle[];
  reminderPreference: ReminderPreference;
  coachTone: CoachTone;
  dashboardFocus: DashboardFocus;
  targetWeightKg?: number;
  trainingDaysPerWeek?: number;
  proteinConfidence?: "low" | "medium" | "high";
  cardioBaseline?: "low" | "medium" | "high";
  mealTiming?: "structured" | "flexible" | "late_evening";
};

export type OnboardingProfileInput = {
  fullName: string;
  age: number;
  gender: Gender;
  heightCm: number;
  weightKg: number;
  fitnessGoal: FitnessGoalId;
  activityLevel: ActivityLevelId;
  personalization?: PersonalizationProfile;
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
    handle?: string;
    bio?: string;
    dietPreference?: string;
    units: Units;
    onboardingCompleted: boolean;
    onboardingSkipped: boolean;
    personalization?: PersonalizationProfile;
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
  handle?: string | null;
  bio?: string | null;
  experience_level: ExperienceLevel | null;
  motivation_style: MotivationStyle | null;
  biggest_barrier: BiggestBarrier | null;
  biggest_barriers?: BiggestBarrier[] | null;
  preferred_workout_type: PreferredWorkoutType | null;
  preferred_workout_types?: PreferredWorkoutType[] | null;
  nutrition_style: NutritionStyle | null;
  nutrition_styles?: NutritionStyle[] | null;
  reminder_preference: ReminderPreference | null;
  coach_tone: CoachTone | null;
  dashboard_focus: DashboardFocus | null;
  target_weight_kg: number | null;
  training_days_per_week: number | null;
  protein_confidence: PersonalizationProfile["proteinConfidence"] | null;
  cardio_baseline: PersonalizationProfile["cardioBaseline"] | null;
  meal_timing: PersonalizationProfile["mealTiming"] | null;
};

export async function createProfile(user: User, data: OnboardingProfileInput) {
  return upsertProfile(user, data, true);
}

export async function updateProfile(user: User, data: OnboardingProfileInput) {
  return upsertProfile(user, data, true);
}

/** Updates a single profile metric without requiring the full onboarding form. */
export async function updateProfileWeight(userId: string, weightKg: number) {
  if (!supabase) {
    throw new Error("Supabase is not configured. Profile changes cannot be saved yet.");
  }

  const safeWeight = Math.round(Math.max(0, weightKg) * 10) / 10;
  const { error } = await supabase
    .from("profiles")
    .update({ weight_kg: safeWeight, updated_at: new Date().toISOString() })
    .eq("id", userId);

  if (error) {
    throw error;
  }
}

export async function savePersonalInfoDraft(user: User, data: PersonalInfoDraftInput) {
  const draft: OnboardingProfileInput = {
    ...data,
    fitnessGoal: "maintain",
    activityLevel: "sedentary"
  };

  if (!supabase) {
    throw new Error("Supabase is not configured. Profile drafts cannot be saved yet.");
  }

  const targets = calculateTargets(draft);
  const { error } = await upsertProfileRow({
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
    throw new Error("Supabase is not configured. Profile drafts cannot be saved yet.");
  }

  const targets = calculateTargets(draft);
  const { error } = await upsertProfileRow({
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

/**
 * Ensures a real authenticated account has a profile row even when the
 * database trigger has not been applied yet. The row remains incomplete until
 * onboarding is saved, so it cannot be mistaken for verified health data.
 */
export async function ensureProfile(user: User) {
  const existingProfile = await getProfile(user.id);
  if (existingProfile) {
    return existingProfile;
  }

  if (!supabase) {
    throw new Error("Supabase is not configured. Profile provisioning cannot continue.");
  }

  const draft: OnboardingProfileInput = {
    fullName: getUserDisplayName(user),
    age: 0,
    gender: "other",
    heightCm: 0,
    weightKg: 0,
    fitnessGoal: "maintain",
    activityLevel: "sedentary"
  };
  const targets = calculateTargets(draft);
  const { error } = await upsertProfileRow({
    id: user.id,
    email: user.email ?? null,
    full_name: draft.fullName,
    age: draft.age,
    gender: draft.gender,
    height_cm: draft.heightCm,
    weight_kg: draft.weightKg,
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
    onboarding_step: 1,
    onboarding_completed: false,
    onboarding_skipped: false,
    updated_at: new Date().toISOString()
  });

  if (error) {
    throw error;
  }

  const provisionedProfile = await getProfile(user.id);
  if (!provisionedProfile) {
    throw new Error("Your account was created, but its profile could not be initialized.");
  }

  return provisionedProfile;
}

export function calculateTargets(data: OnboardingProfileInput): ProfileTargets {
  const bmr = calculateBmr(data);
  const tdee = bmr * activityMultipliers[data.activityLevel];
  const dailyCalorieGoal = Math.round(adjustCaloriesForGoal(tdee, data.fitnessGoal, data.personalization));
  const proteinFactor = getProteinFactor(data);
  const dailyProteinGoal = roundToTenth(data.weightKg * proteinFactor);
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
    dailyStepGoal: getAdaptiveStepGoal(data),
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
    throw new Error("Supabase is not configured. Profile changes cannot be saved yet.");
  }

  const targets = calculateTargets(data);
  const { error } = await upsertProfileRow({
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
    ...buildPersonalizationPayload(data),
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
    activityLevel: row.activity_level,
    personalization: mapRowToPersonalization(row)
  };
  const targets = calculateTargets(input);

  return {
    id: row.id,
    email: row.email ?? undefined,
    ...input,
    goal: getGoalLabel(row.fitness_goal),
    activityLabel: getActivityLabel(row.activity_level),
    avatarUrl: row.avatar_url ?? undefined,
    handle: row.handle ?? undefined,
    bio: row.bio ?? undefined,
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
    onboardingSkipped: row.onboarding_skipped,
    personalization: input.personalization
  };
}

function getUserDisplayName(user: User) {
  const metadataName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : typeof user.user_metadata?.name === "string"
        ? user.user_metadata.name
        : undefined;
  const trimmedName = metadataName?.trim();
  if (trimmedName) {
    return trimmedName;
  }

  const localPart = user.email?.split("@")[0]?.trim();
  return localPart ? localPart.replace(/[._-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : "Peefit member";
}

export function mapInputToProfile(data: OnboardingProfileInput, email: string | undefined, onboardingCompleted: boolean): ProfileRecord {
  const targets = calculateTargets(data);

  return {
    ...data,
    email,
    ...targets,
    goal: getGoalLabel(data.fitnessGoal),
    activityLabel: getActivityLabel(data.activityLevel),
    dietPreference: data.personalization?.nutritionStyle,
    units: "metric",
    onboardingCompleted,
    onboardingSkipped: false,
    personalization: data.personalization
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

function adjustCaloriesForGoal(tdee: number, goal: FitnessGoalId, personalization?: PersonalizationProfile) {
  if (goal === "lose_fat") {
    return tdee - (personalization?.experienceLevel === "beginner" || personalization?.motivationStyle === "gentle" ? 350 : 500);
  }

  if (goal === "build_muscle") {
    return tdee + (personalization?.experienceLevel === "advanced" ? 450 : 300);
  }

  return tdee;
}

async function upsertProfileRow(payload: Record<string, unknown>) {
  if (!supabase) {
    return { error: null };
  }

  const result = await supabase.from("profiles").upsert(payload);

  if (!result.error || !hasMissingAdaptiveColumnError(result.error)) {
    return result;
  }

  const withoutMultiSelect = omitMultiSelectPayload(payload);
  const compatibilityResult = await supabase.from("profiles").upsert(withoutMultiSelect);
  if (!compatibilityResult.error || !hasMissingAdaptiveColumnError(compatibilityResult.error)) {
    return compatibilityResult;
  }

  const legacyPayload = omitAdaptivePayload(withoutMultiSelect);
  return supabase.from("profiles").upsert(legacyPayload);
}

function omitMultiSelectPayload(payload: Record<string, unknown>) {
  const multiSelectKeys = new Set(["biggest_barriers", "preferred_workout_types", "nutrition_styles"]);
  return Object.fromEntries(Object.entries(payload).filter(([key]) => !multiSelectKeys.has(key)));
}

function buildPersonalizationPayload(data: OnboardingProfileInput) {
  const personalization = data.personalization;

  if (!personalization) {
    return {};
  }

  return {
    experience_level: personalization.experienceLevel,
    motivation_style: personalization.motivationStyle,
    biggest_barrier: personalization.biggestBarrier,
    biggest_barriers: personalization.biggestBarriers ?? [personalization.biggestBarrier],
    preferred_workout_type: personalization.preferredWorkoutType,
    preferred_workout_types: personalization.preferredWorkoutTypes ?? [personalization.preferredWorkoutType],
    nutrition_style: personalization.nutritionStyle,
    nutrition_styles: personalization.nutritionStyles ?? [personalization.nutritionStyle],
    reminder_preference: personalization.reminderPreference,
    coach_tone: personalization.coachTone,
    dashboard_focus: personalization.dashboardFocus,
    target_weight_kg: personalization.targetWeightKg ?? null,
    training_days_per_week: personalization.trainingDaysPerWeek ?? null,
    protein_confidence: personalization.proteinConfidence ?? null,
    cardio_baseline: personalization.cardioBaseline ?? null,
    meal_timing: personalization.mealTiming ?? null,
    diet_preference: personalization.nutritionStyle
  };
}

function mapRowToPersonalization(row: ProfileRow): PersonalizationProfile | undefined {
  if (!row.experience_level && !row.dashboard_focus && !row.biggest_barrier) {
    return undefined;
  }

  return {
    primaryGoal: row.fitness_goal,
    experienceLevel: row.experience_level ?? "beginner",
    motivationStyle: row.motivation_style ?? "gentle",
    biggestBarrier: row.biggest_barrier ?? "consistency",
    biggestBarriers: row.biggest_barriers?.length ? row.biggest_barriers : [row.biggest_barrier ?? "consistency"],
    preferredWorkoutType: row.preferred_workout_type ?? "mixed",
    preferredWorkoutTypes: row.preferred_workout_types?.length ? row.preferred_workout_types : [row.preferred_workout_type ?? "mixed"],
    nutritionStyle: row.nutrition_style ?? "balanced",
    nutritionStyles: row.nutrition_styles?.length ? row.nutrition_styles : [row.nutrition_style ?? "balanced"],
    reminderPreference: row.reminder_preference ?? "gentle",
    coachTone: row.coach_tone ?? "encouraging",
    dashboardFocus: row.dashboard_focus ?? getDashboardFocus(row.fitness_goal),
    targetWeightKg: row.target_weight_kg ?? undefined,
    trainingDaysPerWeek: row.training_days_per_week ?? undefined,
    proteinConfidence: row.protein_confidence ?? undefined,
    cardioBaseline: row.cardio_baseline ?? undefined,
    mealTiming: row.meal_timing ?? undefined
  };
}

function getProteinFactor(data: OnboardingProfileInput) {
  if (data.fitnessGoal === "build_muscle" || data.personalization?.nutritionStyle === "high_protein") {
    return data.personalization?.experienceLevel === "advanced" ? 2.1 : 2;
  }

  if (data.fitnessGoal === "lose_fat") {
    return 1.8;
  }

  if (data.personalization?.experienceLevel === "beginner") {
    return 1.5;
  }

  return 1.7;
}

function getAdaptiveStepGoal(data: OnboardingProfileInput) {
  const focus = data.personalization?.dashboardFocus ?? getDashboardFocus(data.fitnessGoal);

  if (data.activityLevel === "sedentary" || data.personalization?.experienceLevel === "beginner") {
    return focus === "fat_loss" ? 8000 : 7000;
  }

  if (focus === "fat_loss") {
    return 10000;
  }

  if (focus === "performance") {
    return 12000;
  }

  if (focus === "muscle") {
    return 8000;
  }

  return 9000;
}

function getDashboardFocus(goal: FitnessGoalId): DashboardFocus {
  const focus: Record<FitnessGoalId, DashboardFocus> = {
    lose_fat: "fat_loss",
    build_muscle: "muscle",
    maintain: "balance",
    improve_endurance: "performance"
  };

  return focus[goal];
}

function hasMissingAdaptiveColumnError(error: { message?: string; code?: string }) {
  const message = error.message?.toLowerCase() ?? "";
  return error.code === "PGRST204" || message.includes("schema cache") || message.includes("does not exist");
}

function omitAdaptivePayload(payload: Record<string, unknown>) {
  const adaptiveKeys = new Set([
    "experience_level",
    "motivation_style",
    "biggest_barrier",
    "biggest_barriers",
    "preferred_workout_type",
    "preferred_workout_types",
    "nutrition_style",
    "nutrition_styles",
    "reminder_preference",
    "coach_tone",
    "dashboard_focus",
    "target_weight_kg",
    "training_days_per_week",
    "protein_confidence",
    "cardio_baseline",
    "meal_timing"
  ]);

  return Object.fromEntries(Object.entries(payload).filter(([key]) => !adaptiveKeys.has(key)));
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
