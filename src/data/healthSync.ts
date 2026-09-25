import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

import { progressSeries, todaySummary } from "./mockHealth";
import { type AppPreferences } from "./preferences";
import i18n from "../i18n";
import { getStepsForDateRange, getTodaySteps, isHealthAvailable, syncStepsToSupabase } from "../services/HealthService";
import { formatLocalizedDate } from "../utils/localeFormat";

export type HealthSource = "Peefit Step Counter" | "Apple Health" | "Health Connect" | "Manual";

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
  const storedSummary = await loadStoredValue(todayHealthKey, todaySummary);
  const stepRecord = await getTodaySteps().catch(() => undefined);
  const steps = stepRecord?.stepCount || storedSummary.steps;

  return {
    ...storedSummary,
    steps,
    activeMinutes: Math.max(0, Math.round(steps / 130)),
    aiInsight: !stepRecord || stepRecord.source === "manual"
      ? i18n.t("settings.manualStepsActive")
      : i18n.t("settings.phoneStepsSynced")
  };
}

export async function loadHealthProgressSeries(): Promise<HealthProgressSeries> {
  return loadStoredValue(progressHealthKey, progressSeries);
}

export async function loadHealthSyncStatus(preferences: AppPreferences): Promise<HealthSyncStatus> {
  const syncMeta = await loadSyncMeta();
  const source = resolvePreferredSource(preferences);
  const nativeAvailable = isNativeSourceAvailable(source);
  const availability = await isHealthAvailable();
  const connected = source !== "Manual" && sourceMatchesAvailability(source, availability.source);

  return {
    source,
    connected,
    nativeAvailable: availability.available,
    lastSyncedAt: syncMeta?.lastSyncedAt,
    message: buildSyncMessage({
      source,
      connected,
      nativeAvailable: availability.available,
      lastSyncedAt: syncMeta?.lastSyncedAt
    })
  };
}

export async function syncPreviewHealthData(preferences: AppPreferences, userId?: string): Promise<HealthSyncStatus> {
  const source = resolvePreferredSource(preferences);
  const syncedAt = new Date().toISOString();
  const nextProgress = await buildSyncedProgressSeries(userId);
  const nextToday = buildPreviewTodaySummary(nextProgress);
  const availability = await isHealthAvailable();

  if (userId) {
    await syncStepsToSupabase(userId);
  }

  await Promise.all([
    AsyncStorage.setItem(todayHealthKey, JSON.stringify(nextToday)),
    AsyncStorage.setItem(progressHealthKey, JSON.stringify(nextProgress)),
    AsyncStorage.setItem(syncMetaKey, JSON.stringify({ source, lastSyncedAt: syncedAt } satisfies HealthSyncMeta))
  ]);

  return {
    source,
    connected: source !== "Manual" && sourceMatchesAvailability(source, availability.source),
    nativeAvailable: availability.available,
    lastSyncedAt: syncedAt,
    message: i18n.t("settings.stepsSyncedIntoApp", { source })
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

  if (preferences.healthConnectEnabled && Platform.OS === "android") {
    return "Peefit Step Counter";
  }

  if (preferences.healthKitEnabled) {
    return "Apple Health";
  }

  if (preferences.healthConnectEnabled) {
    return "Health Connect";
  }

  return "Manual";
}

function isNativeSourceAvailable(source: HealthSource) {
  if (source === "Peefit Step Counter") {
    return Platform.OS === "android";
  }

  if (source === "Apple Health") {
    return Platform.OS === "ios";
  }

  if (source === "Health Connect") {
    return Platform.OS === "android";
  }

  return false;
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

async function buildSyncedProgressSeries(userId?: string): Promise<HealthProgressSeries> {
  const end = new Date();
  end.setDate(end.getDate() + 1);
  const start = new Date(end);
  start.setDate(end.getDate() - progressSeries.steps.length);
  const stepRecords = await getStepsForDateRange(start, end, userId);

  return {
    ...progressSeries,
    steps: progressSeries.steps.map((value, index) => stepRecords[index]?.stepCount || value),
    caloriesOut: progressSeries.caloriesOut.map((value, index) => Math.max(120, Math.round((stepRecords[index]?.stepCount || value) * 0.052)))
  };
}

function buildPreviewTodaySummary(series: HealthProgressSeries): TodayHealthSummary {
  const steps = series.steps[Math.min(2, series.steps.length - 1)] ?? todaySummary.steps;
  const caloriesBurned = series.caloriesOut[Math.min(2, series.caloriesOut.length - 1)] ?? todaySummary.caloriesBurned;
  const activeMinutes = Math.max(28, Math.round(steps / 130));
  const dateLabel = formatLocalizedDate(new Date(), i18n.language, {
    weekday: "long",
    month: "short",
    day: "numeric"
  });

  return {
    ...todaySummary,
    dateLabel,
    steps,
    caloriesBurned,
    activeMinutes,
    aiInsight: i18n.t("settings.syncedActivityReady")
  };
}

function buildSyncMessage(status: Omit<HealthSyncStatus, "message">) {
  if (status.source === "Manual") {
    return i18n.t("settings.phoneHealthSyncUnavailable");
  }

  if (!status.nativeAvailable) {
    return i18n.t("settings.nativeSyncMismatch", { source: status.source });
  }

  if (status.lastSyncedAt) {
    return i18n.t("settings.lastStepSync", { source: status.source, time: formatSyncTime(status.lastSyncedAt) });
  }

  return i18n.t("settings.requestPhonePermissions", { source: status.source });
}

function sourceMatchesAvailability(source: HealthSource, availableSource: string) {
  return (source === "Peefit Step Counter" && (availableSource === "phone_sensor" || availableSource === "healthconnect")) ||
    (source === "Apple Health" && availableSource === "healthkit") ||
    (source === "Health Connect" && availableSource === "healthconnect");
}

function formatSyncTime(value: string) {
  return formatLocalizedDate(new Date(value), i18n.language, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}
