import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

import { progressSeries, todaySummary } from "./mockHealth";
import { type AppPreferences } from "./preferences";

export type HealthSource = "Apple Health" | "Google Fit" | "Preview";

export type HealthSyncStatus = {
  source: HealthSource;
  connected: boolean;
  nativeAvailable: boolean;
  lastSyncedAt?: string;
  message: string;
};

export type TodayHealthSummary = typeof todaySummary;
export type HealthProgressSeries = typeof progressSeries;

const todayHealthKey = "fitai:health:today";
const progressHealthKey = "fitai:health:progress";
const syncMetaKey = "fitai:health:syncMeta";

type HealthSyncMeta = {
  source: HealthSource;
  lastSyncedAt: string;
};

export async function loadTodayHealthSummary(): Promise<TodayHealthSummary> {
  return loadStoredValue(todayHealthKey, todaySummary);
}

export async function loadHealthProgressSeries(): Promise<HealthProgressSeries> {
  return loadStoredValue(progressHealthKey, progressSeries);
}

export async function loadHealthSyncStatus(preferences: AppPreferences): Promise<HealthSyncStatus> {
  const syncMeta = await loadSyncMeta();
  const source = resolvePreferredSource(preferences);
  const nativeAvailable = isNativeSourceAvailable(source);
  const connected = source !== "Preview" && (preferences.healthKitEnabled || preferences.googleFitEnabled);

  return {
    source,
    connected,
    nativeAvailable,
    lastSyncedAt: syncMeta?.lastSyncedAt,
    message: buildSyncMessage({
      source,
      connected,
      nativeAvailable,
      lastSyncedAt: syncMeta?.lastSyncedAt
    })
  };
}

export async function syncPreviewHealthData(preferences: AppPreferences): Promise<HealthSyncStatus> {
  const source = resolvePreferredSource(preferences);
  const syncedAt = new Date().toISOString();
  const nextProgress = buildPreviewProgressSeries();
  const nextToday = buildPreviewTodaySummary(nextProgress);

  await Promise.all([
    AsyncStorage.setItem(todayHealthKey, JSON.stringify(nextToday)),
    AsyncStorage.setItem(progressHealthKey, JSON.stringify(nextProgress)),
    AsyncStorage.setItem(syncMetaKey, JSON.stringify({ source, lastSyncedAt: syncedAt } satisfies HealthSyncMeta))
  ]);

  return {
    source,
    connected: source !== "Preview" && (preferences.healthKitEnabled || preferences.googleFitEnabled),
    nativeAvailable: isNativeSourceAvailable(source),
    lastSyncedAt: syncedAt,
    message: `${source} preview data synced into Today and Progress.`
  };
}

export async function resetHealthPreviewData(preferences: AppPreferences): Promise<HealthSyncStatus> {
  await Promise.all([
    AsyncStorage.removeItem(todayHealthKey),
    AsyncStorage.removeItem(progressHealthKey),
    AsyncStorage.removeItem(syncMetaKey)
  ]);

  return loadHealthSyncStatus(preferences);
}

function resolvePreferredSource(preferences: AppPreferences): HealthSource {
  if (preferences.healthKitEnabled && Platform.OS === "ios") {
    return "Apple Health";
  }

  if (preferences.googleFitEnabled && Platform.OS === "android") {
    return "Google Fit";
  }

  if (preferences.healthKitEnabled) {
    return "Apple Health";
  }

  if (preferences.googleFitEnabled) {
    return "Google Fit";
  }

  return "Preview";
}

function isNativeSourceAvailable(source: HealthSource) {
  if (source === "Apple Health") {
    return Platform.OS === "ios";
  }

  if (source === "Google Fit") {
    return Platform.OS === "android";
  }

  return true;
}

async function loadStoredValue<T>(key: string, fallback: T): Promise<T> {
  const storedValue = await AsyncStorage.getItem(key);
  if (!storedValue) {
    return fallback;
  }

  try {
    return {
      ...fallback,
      ...(JSON.parse(storedValue) as Partial<T>)
    };
  } catch {
    return fallback;
  }
}

async function loadSyncMeta() {
  const storedMeta = await AsyncStorage.getItem(syncMetaKey);
  if (!storedMeta) {
    return undefined;
  }

  try {
    return JSON.parse(storedMeta) as HealthSyncMeta;
  } catch {
    return undefined;
  }
}

function buildPreviewProgressSeries(): HealthProgressSeries {
  const date = new Date();
  const daySeed = date.getDate() + date.getMonth() + 1;

  return {
    ...progressSeries,
    steps: progressSeries.steps.map((value, index) => value + ((daySeed + index) % 5) * 230),
    caloriesOut: progressSeries.caloriesOut.map((value, index) => value + ((daySeed + index) % 4) * 18)
  };
}

function buildPreviewTodaySummary(series: HealthProgressSeries): TodayHealthSummary {
  const steps = series.steps[Math.min(2, series.steps.length - 1)] ?? todaySummary.steps;
  const caloriesBurned = series.caloriesOut[Math.min(2, series.caloriesOut.length - 1)] ?? todaySummary.caloriesBurned;
  const activeMinutes = Math.max(28, Math.round(steps / 130));
  const dateLabel = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric"
  }).format(new Date());

  return {
    ...todaySummary,
    dateLabel,
    steps,
    caloriesBurned,
    activeMinutes,
    aiInsight: "Your synced activity is ready. Keep a steady pace and pair movement with balanced meals today."
  };
}

function buildSyncMessage(status: Omit<HealthSyncStatus, "message">) {
  if (status.source === "Preview") {
    return "No health source selected. Use preview sync for browser testing.";
  }

  if (!status.nativeAvailable) {
    return `${status.source} is saved as your preference, but native sync is only available on the matching phone platform.`;
  }

  if (status.lastSyncedAt) {
    return `${status.source} is selected. Last preview sync: ${formatSyncTime(status.lastSyncedAt)}.`;
  }

  return `${status.source} is selected. Native permission wiring comes in the phone-build phase.`;
}

function formatSyncTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}
