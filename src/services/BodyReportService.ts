import { HealthCalculatorFactory } from "body-measurements";
import { Platform, Share } from "react-native";

import type { ActivityLevelId, Gender, UserProfile } from "../data/profile";
import { supabase } from "../lib/supabase";
import { captureApiError } from "./CrashReportingService";
import { trackAppEvent } from "./EventTrackingService";
import { exportBodyReportPDF } from "./PDFExportService";
import type { PDFExportProgressCallback } from "./PDFExportService";

declare const require: (moduleName: string) => unknown;

export type BodyReportInput = {
  heightCm: number;
  weightKg: number;
  age: number;
  gender: Gender;
  activityLevel: ActivityLevelId;
  fitnessGoal?: string;
  waistCm?: number;
  hipCm?: number;
  bodyFatPercent?: number;
  workoutDaysPerWeek?: number;
};

export type BmiCategory = "Underweight" | "Normal" | "Overweight" | "Obese";

export type BodyReportResult = BodyReportInput & {
  bmi: number;
  bmiCategory: BmiCategory;
  bmiColor: string;
  bmr: number;
  tdee: number;
  idealWeightMinKg: number;
  idealWeightMaxKg: number;
  estimatedBodyFatPercent: number;
  bodyFatWasEstimated: boolean;
  leanBodyMassKg: number;
  muscleMassPercent: number;
  waistToHipRatio?: number;
  waistToHeightRatio?: number;
  cardiovascularRisk: RiskLevel;
  metabolicRisk: RiskLevel;
  visceralFatRisk: RiskAssessment;
  obesityClassification: ObesityClassification;
  healthScore: number;
  caloricNeeds: CaloricNeeds;
  proteinTargetG: number;
  carbsTargetG: number;
  fatTargetG: number;
  macroDistribution: {
    protein: number;
    carbs: number;
    fat: number;
  };
  exercisePrescription: ExercisePrescriptionItem[];
  weeklyWeightLossProjectionKg: number;
  monthlyWeightLossProjectionKg: number;
  recommendations: string[];
};

export type RiskLevel = "Low" | "Medium" | "High";
export type ExtendedRiskLevel = RiskLevel | "N/A";

export type RiskAssessment = {
  level: ExtendedRiskLevel;
  color: string;
  message: string;
};

export type ObesityClassification = {
  label: "Underweight" | "Normal" | "Overweight" | "Obese Class I" | "Obese Class II" | "Obese Class III";
  color: string;
};

export type CaloricNeeds = {
  maintenance: number;
  target: number;
  deficit: number;
  weeklyLoss: number;
};

export type ExercisePrescriptionItem = {
  title: string;
  frequency: string;
  caloriesBurned: number;
  note: string;
};

export type SavedBodyReport = BodyReportResult & {
  id: string;
  userId: string;
  createdAt: string;
};

type BodyReportRow = {
  id: string;
  user_id: string;
  height_cm: number | string;
  weight_kg: number | string;
  age: number;
  gender: Gender;
  activity_level?: ActivityLevelId | null;
  waist_cm?: number | string | null;
  hip_cm?: number | string | null;
  body_fat_percent?: number | string | null;
  workout_days_per_week?: number | string | null;
  bmi: number | string;
  bmi_category?: BmiCategory | null;
  bmr: number | string;
  tdee: number | string;
  ideal_weight_min_kg?: number | string | null;
  ideal_weight_max_kg?: number | string | null;
  recommendations?: string[] | null;
  created_at: string;
};

type BodyReportHistoryRow = {
  id: string;
  user_id: string;
  report_data: BodyReportResult;
  created_at: string;
};

export type BodyReportHistoryDateRange = {
  from?: string;
  to?: string;
};

const activityMultipliers: Record<ActivityLevelId, number> = {
  sedentary: 1.2,
  lightly_active: 1.375,
  moderately_active: 1.55,
  very_active: 1.725,
  extra_active: 1.9
};

export const bodyReportActivityOptions: Array<{ id: ActivityLevelId; label: string }> = [
  { id: "sedentary", label: "Sedentary" },
  { id: "lightly_active", label: "Lightly Active" },
  { id: "moderately_active", label: "Moderately Active" },
  { id: "very_active", label: "Very Active" },
  { id: "extra_active", label: "Extra Active" }
];

export const bodyReportGenderOptions: Array<{ id: Gender; label: string }> = [
  { id: "female", label: "Female" },
  { id: "male", label: "Male" },
  { id: "other", label: "Other" }
];

export function buildBodyReportInputFromProfile(profile: UserProfile): Partial<BodyReportInput> {
  return {
    heightCm: profile.heightCm,
    weightKg: profile.weightKg,
    age: profile.age,
    gender: profile.gender,
    activityLevel: profile.activityLevel ?? "sedentary",
    fitnessGoal: profile.fitnessGoal ?? profile.goal
  };
}

export function calculateBMI(weightKg: number, heightCm: number) {
  const heightM = heightCm / 100;
  return round(weightKg / (heightM * heightM));
}

export function calculateBMR(weightKg: number, heightCm: number, age: number, gender: Gender) {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return Math.round(gender === "male" ? base + 5 : base - 161);
}

export function calculateTDEE(bmr: number, activityLevel: ActivityLevelId) {
  return Math.round(bmr * activityMultipliers[activityLevel]);
}

export function generateBodyReport(input: BodyReportInput): BodyReportResult {
  const calculator = createHealthCalculator(input);
  const bmi = round(safeCalculation(() => calculator.getBmi(), calculateBMI(input.weightKg, input.heightCm)));
  const bmiCategory = getBmiCategory(bmi);
  const bmr = Math.round(safeCalculation(() => calculator.getBmrMifflinStJeor(), calculateBMR(input.weightKg, input.heightCm, input.age, input.gender)));
  const tdee = Math.round(safeCalculation(() => calculator.getTdeeMifflinStJeor(), calculateTDEE(bmr, input.activityLevel)));
  const heightM = input.heightCm / 100;
  const idealWeight = safeCalculation(() => calculator.getIdealWeight(), [18.5 * heightM * heightM, 24.9 * heightM * heightM] as [number, number]);
  const idealWeightMinKg = round(idealWeight[0]);
  const idealWeightMaxKg = round(idealWeight[1]);
  const estimatedBodyFatPercent = round(input.bodyFatPercent ?? safeCalculation(() => calculator.getBodyFatPercentage(), estimateBodyFatPercent(bmi, input.age, input.gender)));
  const bodyFatWasEstimated = !input.bodyFatPercent;
  const leanBodyMassKg = round(safeCalculation(() => calculator.getLeanBodyMass(), input.weightKg * (1 - estimatedBodyFatPercent / 100)));
  const muscleMassPercent = round(Math.max(20, Math.min(75, (leanBodyMassKg / input.weightKg) * 100 - 10)));
  const waistToHipRatio = input.waistCm && input.hipCm ? roundRatio(safeCalculation(() => calculator.getWaistToHipRatio(), input.waistCm / input.hipCm)) : undefined;
  const waistToHeightRatio = input.waistCm ? roundRatio(safeCalculation(() => calculator.getWaistToHeightRatio(), input.waistCm / input.heightCm)) : undefined;
  const cardiovascularAssessment = calculateCardiovascularRisk(input, bmiCategory, waistToHipRatio);
  const metabolicAssessment = calculateMetabolicRisk(input, bmiCategory, estimatedBodyFatPercent, waistToHeightRatio);
  const visceralFatRisk = calculateVisceralFatRisk(waistToHeightRatio);
  const obesityClassification = getObesityClassification(bmi);
  const cardiovascularRisk = normalizeRiskLevel(cardiovascularAssessment.level);
  const metabolicRisk = normalizeRiskLevel(metabolicAssessment.level);
  const healthScore = calculateHealthScore(bmiCategory, cardiovascularRisk, metabolicRisk, input);
  const caloricNeeds = calculateCaloricNeeds(tdee, input.fitnessGoal);
  const nutritionTargets = calculateNutritionTargets(input.weightKg, caloricNeeds.target, input.fitnessGoal);
  const exercisePrescription = buildExercisePrescription(input, tdee);
  const weeklyWeightLossProjectionKg = round(caloricNeeds.weeklyLoss);
  const monthlyWeightLossProjectionKg = round(weeklyWeightLossProjectionKg * 4.345);

  return {
    ...input,
    bmi,
    bmiCategory,
    bmiColor: getBmiColor(bmiCategory),
    bmr,
    tdee,
    idealWeightMinKg,
    idealWeightMaxKg,
    estimatedBodyFatPercent,
    bodyFatWasEstimated,
    leanBodyMassKg,
    muscleMassPercent,
    waistToHipRatio,
    waistToHeightRatio,
    cardiovascularRisk,
    metabolicRisk,
    visceralFatRisk,
    obesityClassification,
    healthScore,
    caloricNeeds,
    proteinTargetG: nutritionTargets.protein,
    carbsTargetG: nutritionTargets.carbs,
    fatTargetG: nutritionTargets.fat,
    macroDistribution: nutritionTargets.distribution,
    exercisePrescription,
    weeklyWeightLossProjectionKg,
    monthlyWeightLossProjectionKg,
    recommendations: buildRecommendations(input, bmiCategory, tdee, cardiovascularRisk, metabolicRisk)
  };
}

export async function saveBodyReport(userId: string, report: BodyReportResult) {
  if (!supabase) {
    return null;
  }

  const historyResponse = await supabase
    .from("body_reports_history")
    .insert({
      user_id: userId,
      report_data: report,
      created_at: new Date().toISOString()
    })
    .select("*")
    .single<BodyReportHistoryRow>();

  if (!historyResponse.error && historyResponse.data) {
    void trackBodyReportGenerated(userId, report);
    return mapBodyReportHistoryRow(historyResponse.data);
  }

  if (!isMissingBodyReportHistoryTableError(historyResponse.error)) {
    captureApiError(historyResponse.error, {
      service: "BodyReportService",
      operation: "saveBodyReport",
      table: "body_reports_history"
    });
    throw historyResponse.error;
  }

  const savedLegacyReport = await saveLegacyBodyReport(userId, report);
  void trackBodyReportGenerated(userId, report);
  return savedLegacyReport;
}

async function saveLegacyBodyReport(userId: string, report: BodyReportResult) {
  if (!supabase) {
    return null;
  }

  const payload = {
    user_id: userId,
    height_cm: report.heightCm,
    weight_kg: report.weightKg,
    age: report.age,
    gender: report.gender,
    activity_level: report.activityLevel,
    waist_cm: report.waistCm ?? null,
    hip_cm: report.hipCm ?? null,
    body_fat_percent: report.bodyFatPercent ?? null,
    workout_days_per_week: report.workoutDaysPerWeek ?? null,
    bmi: report.bmi,
    bmi_category: report.bmiCategory,
    health_category: report.bmiCategory,
    bmr: report.bmr,
    tdee: report.tdee,
    ideal_weight_min_kg: report.idealWeightMinKg,
    ideal_weight_max_kg: report.idealWeightMaxKg,
    recommendations: report.recommendations
  };

  let response = await supabase
    .from("body_reports")
    .insert(payload)
    .select("*")
    .single<BodyReportRow>();

  if (response.error && isMissingOptionalColumnError(response.error)) {
    const { hip_cm: _hipCm, workout_days_per_week: _workoutDaysPerWeek, ...legacyPayload } = payload;
    response = await supabase
      .from("body_reports")
      .insert(legacyPayload)
      .select("*")
      .single<BodyReportRow>();
  }

  const { data, error } = response;

  if (error) {
    captureApiError(error, {
      service: "BodyReportService",
      operation: "saveBodyReport",
      table: "body_reports"
    });
    throw error;
  }

  return mapBodyReportRow(data);
}

export async function getBodyReportHistory(userId: string, limit = 7, range: BodyReportHistoryDateRange = {}) {
  if (!supabase) {
    return [];
  }

  let historyQuery = supabase
    .from("body_reports_history")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (range.from) {
    historyQuery = historyQuery.gte("created_at", range.from);
  }

  if (range.to) {
    historyQuery = historyQuery.lte("created_at", range.to);
  }

  const historyResponse = await historyQuery.limit(limit).returns<BodyReportHistoryRow[]>();

  if (!historyResponse.error) {
    return historyResponse.data.map(mapBodyReportHistoryRow);
  }

  if (!isMissingBodyReportHistoryTableError(historyResponse.error)) {
    throw historyResponse.error;
  }

  let legacyQuery = supabase
    .from("body_reports")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (range.from) {
    legacyQuery = legacyQuery.gte("created_at", range.from);
  }

  if (range.to) {
    legacyQuery = legacyQuery.lte("created_at", range.to);
  }

  const { data, error } = await legacyQuery.limit(limit).returns<BodyReportRow[]>();

  if (error) {
    throw error;
  }

  return data.map(mapBodyReportRow);
}

export async function getBodyReportsByDateRange(userId: string, from?: string, to?: string, limit = 7) {
  return getBodyReportHistory(userId, limit, { from, to });
}

export async function exportBodyReportPdf(report: BodyReportResult, profile?: UserProfile, onProgress?: PDFExportProgressCallback) {
  await exportBodyReportPDF(report, profile, onProgress);
  return "Body report PDF generated.";
}

function mapBodyReportRow(row: BodyReportRow): SavedBodyReport {
  const report = generateBodyReport({
    heightCm: Number(row.height_cm),
    weightKg: Number(row.weight_kg),
    age: Number(row.age),
    gender: row.gender,
    activityLevel: row.activity_level ?? "sedentary",
    waistCm: row.waist_cm ? Number(row.waist_cm) : undefined,
    hipCm: row.hip_cm ? Number(row.hip_cm) : undefined,
    bodyFatPercent: row.body_fat_percent ? Number(row.body_fat_percent) : undefined,
    workoutDaysPerWeek: row.workout_days_per_week ? Number(row.workout_days_per_week) : undefined
  });

  return {
    ...report,
    bmi: Number(row.bmi ?? report.bmi),
    bmiCategory: row.bmi_category ?? report.bmiCategory,
    bmr: Number(row.bmr ?? report.bmr),
    tdee: Number(row.tdee ?? report.tdee),
    idealWeightMinKg: Number(row.ideal_weight_min_kg ?? report.idealWeightMinKg),
    idealWeightMaxKg: Number(row.ideal_weight_max_kg ?? report.idealWeightMaxKg),
    recommendations: row.recommendations ?? report.recommendations,
    id: row.id,
    userId: row.user_id,
    createdAt: row.created_at
  };
}

function mapBodyReportHistoryRow(row: BodyReportHistoryRow): SavedBodyReport {
  return {
    ...row.report_data,
    id: row.id,
    userId: row.user_id,
    createdAt: row.created_at
  };
}

function trackBodyReportGenerated(userId: string, report: BodyReportResult) {
  return trackAppEvent(userId, "generate_report", {
    bmi: Number(report.bmi.toFixed(1)),
    bmiCategory: report.bmiCategory,
    tdee: Math.round(report.tdee),
    activityLevel: report.activityLevel
  });
}

function isMissingOptionalColumnError(error: { message?: string; details?: string | null; code?: string }) {
  const text = `${error.code ?? ""} ${error.message ?? ""} ${error.details ?? ""}`.toLowerCase();
  return text.includes("hip_cm") || text.includes("workout_days_per_week");
}

function isMissingBodyReportHistoryTableError(error: { message?: string; details?: string | null; code?: string } | null) {
  if (!error) {
    return false;
  }

  const text = `${error.code ?? ""} ${error.message ?? ""} ${error.details ?? ""}`.toLowerCase();
  return text.includes("42p01") || text.includes("body_reports_history") || text.includes("schema cache");
}

function getBmiCategory(bmi: number): BmiCategory {
  if (bmi < 18.5) {
    return "Underweight";
  }
  if (bmi < 25) {
    return "Normal";
  }
  if (bmi < 30) {
    return "Overweight";
  }
  return "Obese";
}

function getBmiColor(category: BmiCategory) {
  if (category === "Normal") {
    return "#00f5a0";
  }
  if (category === "Underweight") {
    return "#47d6ff";
  }
  if (category === "Overweight") {
    return "#ffb300";
  }
  return "#ff6b6b";
}

function estimateBodyFatPercent(bmi: number, age: number, gender: Gender) {
  const sexAdjustment = gender === "male" ? 16.2 : gender === "female" ? 5.4 : 10.8;
  return Math.max(8, Math.min(55, 1.2 * bmi + 0.23 * age - sexAdjustment));
}

function calculateCardiovascularRisk(input: BodyReportInput, bmiCategory: BmiCategory, waistToHipRatio?: number): RiskAssessment {
  if (!input.waistCm || !input.hipCm || !waistToHipRatio) {
    return {
      level: "N/A",
      color: "#6b7280",
      message: "Add waist and hip measurements for a cardiovascular risk estimate."
    };
  }

  const waistRisk = input.gender === "male" ? input.waistCm >= 102 : input.waistCm >= 88;
  const ratioRisk = input.gender === "male" ? waistToHipRatio >= 0.9 : waistToHipRatio >= 0.85;

  if (bmiCategory === "Obese" || waistRisk || ratioRisk) {
    return {
      level: "High",
      color: "#f87171",
      message: input.gender === "male" ? "WHR at or above 0.90 or elevated waist indicates higher risk." : "WHR at or above 0.85 or elevated waist indicates higher risk."
    };
  }
  if (bmiCategory === "Overweight" || (input.gender === "male" ? waistToHipRatio >= 0.8 : waistToHipRatio >= 0.75)) {
    return {
      level: "Medium",
      color: "#fbbf24",
      message: "Risk is moderate. Track waist and activity trends consistently."
    };
  }
  return {
    level: "Low",
    color: "#34d399",
    message: "Waist-to-hip ratio is in a lower-risk range."
  };
}

function calculateMetabolicRisk(input: BodyReportInput, bmiCategory: BmiCategory, bodyFatPercent: number, waistToHeightRatio?: number): RiskAssessment {
  const bodyFatRisk = input.gender === "male" ? bodyFatPercent >= 25 : bodyFatPercent >= 32;

  if (bmiCategory === "Obese" || bodyFatRisk || (waistToHeightRatio !== undefined && waistToHeightRatio > 0.5)) {
    return {
      level: "High",
      color: "#f87171",
      message: "BMI, body fat, or waist-to-height ratio suggests elevated metabolic risk."
    };
  }
  if (bmiCategory === "Overweight" || bodyFatPercent >= 22 || (waistToHeightRatio !== undefined && waistToHeightRatio > 0.45)) {
    return {
      level: "Medium",
      color: "#fbbf24",
      message: "Metabolic risk is moderate. Nutrition consistency and activity can help."
    };
  }
  return {
    level: "Low",
    color: "#34d399",
    message: "BMI and composition markers are in a lower-risk range."
  };
}

function calculateHealthScore(bmiCategory: BmiCategory, cardiovascularRisk: RiskLevel, metabolicRisk: RiskLevel, input: BodyReportInput) {
  let score = 92;

  if (bmiCategory === "Underweight" || bmiCategory === "Overweight") {
    score -= 10;
  }
  if (bmiCategory === "Obese") {
    score -= 22;
  }
  score -= riskPenalty(cardiovascularRisk);
  score -= riskPenalty(metabolicRisk);

  if (!input.bodyFatPercent) {
    score -= 4;
  }
  if (!input.hipCm) {
    score -= 3;
  }

  return Math.max(35, Math.min(100, Math.round(score)));
}

function riskPenalty(risk: RiskLevel) {
  if (risk === "High") {
    return 14;
  }
  if (risk === "Medium") {
    return 7;
  }
  return 0;
}

function calculateVisceralFatRisk(waistToHeightRatio?: number): RiskAssessment {
  if (waistToHeightRatio === undefined) {
    return {
      level: "N/A",
      color: "#6b7280",
      message: "Add waist measurement for visceral fat risk screening."
    };
  }
  if (waistToHeightRatio > 0.5) {
    return {
      level: "High",
      color: "#f87171",
      message: "WHtR above 0.50 suggests elevated visceral fat risk."
    };
  }
  return {
    level: "Low",
    color: "#34d399",
    message: "WHtR is below the common elevated-risk threshold."
  };
}

function getObesityClassification(bmi: number): ObesityClassification {
  if (bmi < 18.5) {
    return { label: "Underweight", color: "#47d6ff" };
  }
  if (bmi < 25) {
    return { label: "Normal", color: "#34d399" };
  }
  if (bmi < 30) {
    return { label: "Overweight", color: "#fbbf24" };
  }
  if (bmi < 35) {
    return { label: "Obese Class I", color: "#f87171" };
  }
  if (bmi < 40) {
    return { label: "Obese Class II", color: "#ef4444" };
  }
  return { label: "Obese Class III", color: "#dc2626" };
}

function calculateCaloricNeeds(tdee: number, fitnessGoal?: string): CaloricNeeds {
  const normalizedGoal = normalizeFitnessGoal(fitnessGoal);
  const deficit = normalizedGoal === "lose_fat" ? 500 : normalizedGoal === "build_muscle" ? -300 : 0;
  const target = Math.max(1200, Math.round(tdee - deficit));

  return {
    maintenance: tdee,
    target,
    deficit,
    weeklyLoss: deficit > 0 ? round((deficit * 7) / 7700) : deficit < 0 ? -round((Math.abs(deficit) * 7) / 7700) : 0
  };
}

function calculateNutritionTargets(weightKg: number, targetCalories: number, fitnessGoal?: string) {
  const normalizedGoal = normalizeFitnessGoal(fitnessGoal);
  let proteinPct = 0.3;
  let carbsPct = 0.4;
  let fatPct = 0.3;

  if (normalizedGoal === "build_muscle") {
    proteinPct = 0.35;
    carbsPct = 0.35;
    fatPct = 0.3;
  } else if (normalizedGoal === "lose_fat") {
    proteinPct = 0.35;
    carbsPct = 0.3;
    fatPct = 0.35;
  }

  const calories = Math.round(Math.max(1200, targetCalories));
  const protein = Math.max(Math.round(weightKg * 1.6), Math.round((calories * proteinPct) / 4));
  const fat = Math.round((calories * fatPct) / 9);
  const carbs = Math.round(Math.max(80, (calories - protein * 4 - fat * 9) / 4));
  const macroCalories = protein * 4 + carbs * 4 + fat * 9;

  return {
    calories,
    protein,
    carbs,
    fat,
    distribution: {
      protein: Math.round((protein * 4 / macroCalories) * 100),
      carbs: Math.round((carbs * 4 / macroCalories) * 100),
      fat: Math.round((fat * 9 / macroCalories) * 100)
    }
  };
}

function buildExercisePrescription(input: BodyReportInput, tdee: number): ExercisePrescriptionItem[] {
  const workoutDays = input.workoutDaysPerWeek ?? workoutDaysFromActivity(input.activityLevel);
  const dailyMovement = Math.round(tdee * 0.08);

  return [
    {
      title: "Strength training",
      frequency: `${Math.max(2, Math.min(workoutDays, 5))} days/week`,
      caloriesBurned: Math.round(input.weightKg * 4.8),
      note: "Prioritize full-body compound movements and progressive overload."
    },
    {
      title: "Zone 2 cardio",
      frequency: "2-3 days/week",
      caloriesBurned: Math.round(input.weightKg * 3.5),
      note: "Keep the effort conversational to build endurance without excess fatigue."
    },
    {
      title: "Daily movement",
      frequency: "Most days",
      caloriesBurned: dailyMovement,
      note: "Short walks after meals can improve consistency and energy balance."
    }
  ];
}

function workoutDaysFromActivity(activityLevel: ActivityLevelId) {
  if (activityLevel === "sedentary") {
    return 2;
  }
  if (activityLevel === "lightly_active") {
    return 3;
  }
  if (activityLevel === "moderately_active") {
    return 4;
  }
  return 5;
}

function buildRecommendations(input: BodyReportInput, bmiCategory: BmiCategory, tdee: number, cardiovascularRisk: RiskLevel, metabolicRisk: RiskLevel) {
  const recommendations: string[] = [];

  if (bmiCategory === "Normal") {
    recommendations.push("Maintain your current range with consistent strength training, protein, and daily movement.");
  } else if (bmiCategory === "Underweight") {
    recommendations.push(`Aim for a gentle surplus above your estimated ${tdee} kcal maintenance and prioritize protein-rich meals.`);
  } else {
    recommendations.push(`A gradual calorie target below your estimated ${tdee} kcal maintenance can support fat loss without aggressive restriction.`);
  }

  if (input.bodyFatPercent && input.bodyFatPercent > 0) {
    recommendations.push("Use body fat percentage as a trend metric. Recheck under similar conditions instead of reacting to one reading.");
  } else {
    recommendations.push("Add body fat percentage later if you have a reliable measurement method; BMI alone is a broad screening tool.");
  }

  if (input.waistCm && input.waistCm > 0) {
    recommendations.push("Track waist circumference monthly alongside weight to see body composition changes more clearly.");
  } else {
    recommendations.push("Consider adding waist circumference next time for a better picture of body composition trends.");
  }

  if (cardiovascularRisk !== "Low" || metabolicRisk !== "Low") {
    recommendations.push("Use this as a planning signal, not a diagnosis. If risk markers stay elevated, consider discussing them with a qualified clinician.");
  }

  return recommendations;
}

function createHealthCalculator(input: BodyReportInput) {
  try {
    return HealthCalculatorFactory.createHealthCalculator({
      weight: input.weightKg,
      height: input.heightCm / 100,
      age: input.age,
      gender: input.gender === "male" ? "male" : "female",
      waist: input.waistCm,
      hip: input.hipCm,
      unitSystem: "metric",
      activityLevel: mapActivityLevelForCalculator(input.activityLevel),
      dailyCalories: calculateTDEE(calculateBMR(input.weightKg, input.heightCm, input.age, input.gender), input.activityLevel)
    });
  } catch {
    return createFallbackCalculator(input);
  }
}

function createFallbackCalculator(input: BodyReportInput) {
  return {
    getBmi: () => calculateBMI(input.weightKg, input.heightCm),
    getBmiType: () => getBmiCategory(calculateBMI(input.weightKg, input.heightCm)),
    getBmiPrime: () => calculateBMI(input.weightKg, input.heightCm) / 25,
    getIdealWeight: () => {
      const heightM = input.heightCm / 100;
      return [18.5 * heightM * heightM, 24.9 * heightM * heightM] as [number, number];
    },
    getWaistToHipRatio: () => {
      if (!input.waistCm || !input.hipCm) {
        throw new Error("Missing waist or hip");
      }
      return input.waistCm / input.hipCm;
    },
    getWaistToHeightRatio: () => {
      if (!input.waistCm) {
        throw new Error("Missing waist");
      }
      return input.waistCm / input.heightCm;
    },
    getBodyFatPercentage: () => estimateBodyFatPercent(calculateBMI(input.weightKg, input.heightCm), input.age, input.gender),
    getLeanBodyMass: () => input.weightKg * (1 - estimateBodyFatPercent(calculateBMI(input.weightKg, input.heightCm), input.age, input.gender) / 100),
    getBmrHarrisBenedict: () => calculateBMR(input.weightKg, input.heightCm, input.age, input.gender),
    getBmrMifflinStJeor: () => calculateBMR(input.weightKg, input.heightCm, input.age, input.gender),
    getTdeeHarrisBenedict: () => calculateTDEE(calculateBMR(input.weightKg, input.heightCm, input.age, input.gender), input.activityLevel),
    getTdeeMifflinStJeor: () => calculateTDEE(calculateBMR(input.weightKg, input.heightCm, input.age, input.gender), input.activityLevel),
    getCaloricSurplusOrDeficit: () => 0,
    getEstimatedWeightChangeWeekly: () => 0,
    getEstimatedWeightChangeMonthly: () => 0,
    getEstimateTimeToWeightGoal: () => 0,
    getCaloriesForWeightGoal: () => calculateTDEE(calculateBMR(input.weightKg, input.heightCm, input.age, input.gender), input.activityLevel)
  };
}

function mapActivityLevelForCalculator(activityLevel: ActivityLevelId) {
  if (activityLevel === "lightly_active") {
    return "lightly";
  }
  if (activityLevel === "moderately_active") {
    return "moderately";
  }
  if (activityLevel === "very_active") {
    return "very";
  }
  if (activityLevel === "extra_active") {
    return "extremely";
  }
  return "sedentary";
}

function safeCalculation<T>(calculate: () => T, fallback: T) {
  try {
    const value = calculate();
    if (typeof value === "number" && !Number.isFinite(value)) {
      return fallback;
    }
    return value;
  } catch {
    return fallback;
  }
}

function normalizeRiskLevel(value: ExtendedRiskLevel): RiskLevel {
  return value === "N/A" ? "Medium" : value;
}

function normalizeFitnessGoal(fitnessGoal?: string) {
  const normalized = (fitnessGoal ?? "maintain").toLowerCase().replace(/\s+/g, "_");
  if (normalized.includes("lose") || normalized.includes("fat")) {
    return "lose_fat";
  }
  if (normalized.includes("build") || normalized.includes("muscle")) {
    return "build_muscle";
  }
  return "maintain";
}

async function exportBodyReportForWeb(report: BodyReportResult, profile: UserProfile | undefined, fileName: string) {
  if (typeof document === "undefined") {
    return "Report generated.";
  }

  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 42;
  let y = 42;

  pdf.setFillColor(0, 107, 95);
  pdf.rect(0, 0, pdf.internal.pageSize.getWidth(), 96, "F");
  pdf.setTextColor(255, 255, 255);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(22);
  pdf.text("Peefit Body Report", margin, y);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(11);
  pdf.text(`${profile?.fullName ?? "Peefit member"} health assessment summary`, margin, y + 22);
  y = 126;

  drawPdfMetric(pdf, margin, y, "BMI", `${report.bmi}`, report.bmiCategory);
  drawPdfMetric(pdf, margin + 170, y, "BMR", `${report.bmr}`, "kcal/day");
  drawPdfMetric(pdf, margin + 340, y, "TDEE", `${report.tdee}`, "kcal/day");
  y += 106;

  drawPdfMetric(pdf, margin, y, "Health Score", `${report.healthScore}/100`, "overall");
  drawPdfMetric(pdf, margin + 170, y, "Cardio Risk", report.cardiovascularRisk, "screening");
  drawPdfMetric(pdf, margin + 340, y, "Metabolic Risk", report.metabolicRisk, "screening");
  y += 106;

  pdf.setTextColor(18, 28, 42);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(15);
  pdf.text("Healthy Weight Range", margin, y);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(12);
  pdf.text(`${report.idealWeightMinKg} kg - ${report.idealWeightMaxKg} kg based on BMI 18.5-24.9`, margin, y + 22);
  y += 64;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(15);
  pdf.text("Body Composition", margin, y);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(11);
  pdf.text(`Body fat: ${report.bodyFatPercent ? `${report.bodyFatPercent}%` : `Not provided (estimated ${report.estimatedBodyFatPercent}%)`}`, margin, y + 22);
  pdf.text(`Muscle mass estimate: ${report.muscleMassPercent}%`, margin, y + 38);
  pdf.text(`Waist-to-hip ratio: ${report.waistToHipRatio ?? "Not provided"}`, margin, y + 54);
  y += 90;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(15);
  pdf.text("Nutrition Targets", margin, y);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(11);
  pdf.text(`Protein ${report.proteinTargetG}g · Carbs ${report.carbsTargetG}g · Fat ${report.fatTargetG}g`, margin, y + 22);
  y += 58;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(15);
  pdf.text("Exercise Prescription", margin, y);
  y += 22;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(10);
  report.exercisePrescription.forEach((item) => {
    const lines = pdf.splitTextToSize(`- ${item.title}: ${item.frequency}, ~${item.caloriesBurned} kcal/session. ${item.note}`, 500);
    pdf.text(lines, margin, y);
    y += lines.length * 12 + 8;
  });
  y += 10;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(15);
  pdf.text("Recommendations", margin, y);
  y += 24;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(11);
  report.recommendations.forEach((recommendation) => {
    const lines = pdf.splitTextToSize(`- ${recommendation}`, 500);
    pdf.text(lines, margin, y);
    y += lines.length * 14 + 10;
  });

  pdf.save(`${fileName}.pdf`);
  return "Body report PDF downloaded.";
}

function drawPdfMetric(pdf: WebPdfDocument, x: number, y: number, label: string, value: string, unit: string) {
  pdf.setDrawColor(186, 202, 197);
  pdf.setFillColor(248, 249, 255);
  pdf.roundedRect(x, y, 150, 74, 10, 10, "FD");
  pdf.setTextColor(60, 74, 70);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text(label, x + 12, y + 20);
  pdf.setTextColor(18, 28, 42);
  pdf.setFontSize(18);
  pdf.text(value, x + 12, y + 46);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.text(unit, x + 12, y + 62);
}

function getPdfModule() {
  try {
    return require("react-native-html-to-pdf") as {
      convert?: (options: { html: string; fileName: string; base64?: boolean }) => Promise<{ filePath?: string; uri?: string }>;
    };
  } catch {
    return undefined;
  }
}

function buildBodyReportHtml(report: BodyReportResult, profile?: UserProfile) {
  return `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Arial, sans-serif; color: #121c2a; padding: 28px; }
          h1 { color: #006b5f; }
          .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
          .card { border: 1px solid #bacac5; border-radius: 12px; padding: 14px; }
          .label { color: #3c4a46; font-size: 12px; text-transform: uppercase; }
          .value { font-size: 26px; font-weight: 700; margin-top: 6px; }
          .section { margin-top: 24px; }
          .muted { color: #61736e; }
          li { margin-bottom: 8px; }
        </style>
      </head>
      <body>
        <h1>Peefit Body Report</h1>
        <p>${profile?.fullName ?? "Peefit member"} health assessment summary.</p>
        <div class="grid">
          <div class="card"><div class="label">BMI</div><div class="value">${report.bmi}</div><p>${report.bmiCategory}</p></div>
          <div class="card"><div class="label">BMR</div><div class="value">${report.bmr}</div><p>kcal/day</p></div>
          <div class="card"><div class="label">TDEE</div><div class="value">${report.tdee}</div><p>kcal/day</p></div>
        </div>
        <div class="section grid">
          <div class="card"><div class="label">Health Score</div><div class="value">${report.healthScore}</div><p>/100</p></div>
          <div class="card"><div class="label">Cardio Risk</div><div class="value">${report.cardiovascularRisk}</div><p>screening</p></div>
          <div class="card"><div class="label">Metabolic Risk</div><div class="value">${report.metabolicRisk}</div><p>screening</p></div>
        </div>
        <h2 class="section">Body Composition</h2>
        <p>Body fat: ${report.bodyFatPercent ? `${report.bodyFatPercent}%` : `Not provided — estimated ${report.estimatedBodyFatPercent}%`}</p>
        <p>Muscle mass estimate: ${report.muscleMassPercent}%</p>
        <p>Waist-to-hip ratio: ${report.waistToHipRatio ?? "Not provided"}</p>
        <h2 class="section">Nutrition Analysis</h2>
        <p>Protein target: ${report.proteinTargetG}g · Carbs target: ${report.carbsTargetG}g · Fat target: ${report.fatTargetG}g</p>
        <p class="muted">Macro split: ${report.macroDistribution.protein}% protein, ${report.macroDistribution.carbs}% carbs, ${report.macroDistribution.fat}% fat.</p>
        <h2 class="section">Exercise Prescription</h2>
        <ul>${report.exercisePrescription.map((item) => `<li><strong>${item.title}</strong>: ${item.frequency}, ~${item.caloriesBurned} kcal/session. ${item.note}</li>`).join("")}</ul>
        <p>Projection: ${report.weeklyWeightLossProjectionKg} kg/week or ${report.monthlyWeightLossProjectionKg} kg/month at the suggested calorie target.</p>
        <h2 class="section">Ideal Weight Range</h2>
        <p>${report.idealWeightMinKg} kg - ${report.idealWeightMaxKg} kg based on BMI 18.5-24.9.</p>
        <h2 class="section">Recommendations</h2>
        <ul>${report.recommendations.map((item) => `<li>${item}</li>`).join("")}</ul>
      </body>
    </html>
  `;
}

function stripHtml(html: string) {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}

function roundRatio(value: number) {
  return Math.round(value * 100) / 100;
}

type WebPdfDocument = {
  internal: {
    pageSize: {
      getWidth: () => number;
    };
  };
  setFillColor: (...args: number[]) => void;
  setDrawColor: (...args: number[]) => void;
  setTextColor: (...args: number[]) => void;
  setFont: (name: string, style?: string) => void;
  setFontSize: (size: number) => void;
  rect: (x: number, y: number, width: number, height: number, style?: string) => void;
  roundedRect: (x: number, y: number, width: number, height: number, rx: number, ry: number, style?: string) => void;
  text: (text: string | string[], x: number, y: number) => void;
  splitTextToSize: (text: string, size: number) => string[];
  save: (fileName: string) => void;
};
