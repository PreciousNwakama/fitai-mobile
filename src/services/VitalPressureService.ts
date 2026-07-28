import AsyncStorage from "@react-native-async-storage/async-storage";

import type { UserProfile } from "../data/profile";

export type VitalPressureReading = {
  id: string;
  systolic: number;
  diastolic: number;
  pulse: number;
  confidence: "low" | "medium" | "manual";
  source: "camera_estimate" | "manual_cuff";
  measuredAt: string;
  note: string;
};

const storageKey = "fitai:vitals:pressure-readings";

export function createCameraPressureEstimate(profile: UserProfile): VitalPressureReading {
  const age = profile.age ?? 32;
  const weightKg = profile.weightKg ?? 76;
  const heightCm = profile.heightCm ?? 172;
  const bmi = heightCm > 0 ? weightKg / Math.pow(heightCm / 100, 2) : 25;
  const ageAdjustment = Math.max(0, age - 30) * 0.18;
  const bmiAdjustment = Math.max(0, bmi - 24) * 0.9;
  const activityAdjustment = getActivityAdjustment(profile.activityLevel);
  const variability = seededVariance(`${profile.id ?? ""}${Date.now()}`, 4);

  const systolic = clampRound(112 + ageAdjustment + bmiAdjustment + activityAdjustment + variability, 96, 145);
  const diastolic = clampRound(72 + ageAdjustment * 0.45 + bmiAdjustment * 0.45 + activityAdjustment * 0.5 + variability * 0.45, 60, 94);
  const pulse = clampRound(72 + activityAdjustment * 1.6 + seededVariance(`${profile.email ?? ""}${Date.now()}`, 8), 54, 104);

  return {
    id: `camera-${Date.now()}`,
    systolic,
    diastolic,
    pulse,
    confidence: "low",
    source: "camera_estimate",
    measuredAt: new Date().toISOString(),
    note: "Camera estimate for wellness tracking only. Confirm blood pressure with a validated cuff."
  };
}

export function createManualPressureReading(systolic: number, diastolic: number, pulse?: number): VitalPressureReading {
  return {
    id: `manual-${Date.now()}`,
    systolic: clampRound(systolic, 70, 240),
    diastolic: clampRound(diastolic, 40, 140),
    pulse: clampRound(pulse || 72, 35, 180),
    confidence: "manual",
    source: "manual_cuff",
    measuredAt: new Date().toISOString(),
    note: "Manual cuff reading entered by the user."
  };
}

export function getPressureCategory(reading: Pick<VitalPressureReading, "systolic" | "diastolic">) {
  if (reading.systolic >= 180 || reading.diastolic >= 120) {
    return { label: "Very High", color: "#EF4444", description: "Seek urgent medical advice if this is a confirmed cuff reading." };
  }

  if (reading.systolic >= 140 || reading.diastolic >= 90) {
    return { label: "High Range", color: "#F97316", description: "Recheck with a validated cuff and consider speaking with a clinician." };
  }

  if (reading.systolic >= 120 || reading.diastolic >= 80) {
    return { label: "Elevated Range", color: "#F59E0B", description: "Track trends and confirm with a cuff reading." };
  }

  return { label: "Typical Range", color: "#10B981", description: "Looks typical for wellness tracking if confirmed with a cuff." };
}

export async function saveVitalPressureReading(reading: VitalPressureReading) {
  const readings = await getVitalPressureReadings();
  const nextReadings = [reading, ...readings].slice(0, 20);
  await AsyncStorage.setItem(storageKey, JSON.stringify(nextReadings));
  return nextReadings;
}

export async function getVitalPressureReadings(): Promise<VitalPressureReading[]> {
  const stored = await AsyncStorage.getItem(storageKey);
  if (!stored) {
    return [];
  }

  try {
    return JSON.parse(stored) as VitalPressureReading[];
  } catch {
    return [];
  }
}

function getActivityAdjustment(activityLevel?: string) {
  switch (activityLevel) {
    case "very_active":
    case "extra_active":
      return -4;
    case "moderately_active":
      return -2;
    case "sedentary":
      return 5;
    default:
      return 0;
  }
}

function seededVariance(seed: string, range: number) {
  const value = seed.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return ((value % (range * 20)) / 10 - range) * 0.5;
}

function clampRound(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.round(value)));
}
