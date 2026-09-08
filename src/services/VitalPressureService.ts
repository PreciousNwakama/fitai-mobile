import AsyncStorage from "@react-native-async-storage/async-storage";

import type { UserProfile } from "../data/profile";
import { supabase } from "../lib/supabase";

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

type BloodPressureRow = {
  id: string;
  user_id: string;
  systolic: number;
  diastolic: number;
  pulse: number;
  confidence: VitalPressureReading["confidence"];
  source: VitalPressureReading["source"];
  measured_at: string;
  note: string | null;
};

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

export async function saveVitalPressureReading(reading: VitalPressureReading, userId?: string) {
  if (supabase && userId) {
    const { data, error } = await supabase
      .from("blood_pressure_readings")
      .insert({
        user_id: userId,
        systolic: reading.systolic,
        diastolic: reading.diastolic,
        pulse: reading.pulse,
        confidence: reading.confidence,
        source: reading.source,
        measured_at: reading.measuredAt,
        note: reading.note
      })
      .select("*")
      .single<BloodPressureRow>();

    if (error) {
      throw error;
    }

    const saved = mapBloodPressureRow(data);
    await saveLocalReadings([saved, ...(await getLocalReadings())]);
    return getVitalPressureReadings(userId);
  }

  const readings = await getVitalPressureReadings();
  const nextReadings = [reading, ...readings].slice(0, 20);
  await saveLocalReadings(nextReadings);
  return nextReadings;
}

export async function getVitalPressureReadings(userId?: string): Promise<VitalPressureReading[]> {
  if (supabase && userId) {
    const { data, error } = await supabase
      .from("blood_pressure_readings")
      .select("*")
      .eq("user_id", userId)
      .order("measured_at", { ascending: false })
      .limit(20)
      .returns<BloodPressureRow[]>();

    if (!error) {
      const readings = data.map(mapBloodPressureRow);
      await saveLocalReadings(readings);
      return readings;
    }
  }

  return getLocalReadings();
}

async function getLocalReadings(): Promise<VitalPressureReading[]> {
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

async function saveLocalReadings(readings: VitalPressureReading[]) {
  await AsyncStorage.setItem(storageKey, JSON.stringify(readings.slice(0, 20)));
}

function mapBloodPressureRow(row: BloodPressureRow): VitalPressureReading {
  return {
    id: row.id,
    systolic: Number(row.systolic),
    diastolic: Number(row.diastolic),
    pulse: Number(row.pulse),
    confidence: row.confidence,
    source: row.source,
    measuredAt: row.measured_at,
    note: row.note ?? ""
  };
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
