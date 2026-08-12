import AsyncStorage from "@react-native-async-storage/async-storage";
import { NativeModules, Platform } from "react-native";

import { supabase } from "../lib/supabase";

declare const require: (moduleName: string) => unknown;
const nativeRequire = typeof require === "function" ? require : undefined;

export type StepSource = "healthkit" | "healthconnect" | "manual";

export type DailyStepRecord = {
  id?: string;
  userId?: string;
  stepCount: number;
  source: StepSource;
  date: string;
  createdAt?: string;
};

export type HealthAvailability = {
  available: boolean;
  source: StepSource;
  message: string;
};

export type HealthPermissionResult = {
  granted: boolean;
  source: StepSource;
  message: string;
};

type NativeReadResult = {
  steps: number;
  source: StepSource;
};

type DailyStepsRow = {
  id: string;
  user_id: string;
  step_count: number;
  source: StepSource;
  date: string;
  created_at: string;
};

const manualStepsKey = "fitai:health:manualSteps";
const healthPermissionKey = "fitai:health:permission";

export async function isHealthAvailable(): Promise<HealthAvailability> {
  if (Platform.OS === "ios") {
    const healthKit = getAppleHealthKit();
    return {
      available: Boolean(healthKit),
      source: "healthkit",
      message: healthKit
        ? "HealthKit is available in this iOS build."
        : "HealthKit native module is not available in this build. Use manual steps."
    };
  }

  if (Platform.OS === "android") {
    const healthConnect = getHealthConnectModule();
    return {
      available: Boolean(healthConnect),
      source: "healthconnect",
      message: healthConnect
        ? "Health Connect is available in this Android build."
        : "Health Connect native module is not available in this build. Use manual steps."
    };
  }

  return {
    available: false,
    source: "manual",
    message: "Browser preview does not support phone health APIs. Use manual steps."
  };
}

export async function requestPermissions(): Promise<HealthPermissionResult> {
  if (Platform.OS === "ios") {
    try {
      await requestHealthKitPermission();
      await AsyncStorage.setItem(healthPermissionKey, JSON.stringify({ source: "healthkit", granted: true }));
      return { granted: true, source: "healthkit", message: "HealthKit step access granted." };
    } catch (error) {
      await AsyncStorage.setItem(healthPermissionKey, JSON.stringify({ source: "healthkit", granted: false }));
      return { granted: false, source: "healthkit", message: getErrorMessage(error, "HealthKit step access is unavailable.") };
    }
  }

  if (Platform.OS === "android") {
    try {
      await requestHealthConnectPermission();
      await AsyncStorage.setItem(healthPermissionKey, JSON.stringify({ source: "healthconnect", granted: true }));
      return { granted: true, source: "healthconnect", message: "Health Connect step access granted." };
    } catch (error) {
      await AsyncStorage.setItem(healthPermissionKey, JSON.stringify({ source: "healthconnect", granted: false }));
      return { granted: false, source: "healthconnect", message: getErrorMessage(error, "Health Connect step access is unavailable.") };
    }
  }

  await AsyncStorage.setItem(healthPermissionKey, JSON.stringify({ source: "manual", granted: false }));
  return { granted: false, source: "manual", message: "This runtime does not support native step sync. Use manual step entry." };
}

export async function isConnected(): Promise<boolean> {
  const availability = await isHealthAvailable();
  if (!availability.available || availability.source === "manual") {
    return false;
  }

  try {
    const stored = await AsyncStorage.getItem(healthPermissionKey);
    if (!stored) {
      return false;
    }

    const permission = JSON.parse(stored) as Partial<HealthPermissionResult>;
    return permission.granted === true && permission.source === availability.source;
  } catch {
    return false;
  }
}

export async function getTodaySteps(userId?: string, now = new Date()): Promise<DailyStepRecord> {
  const { start, end } = getLocalDayBounds(now);
  const records = await getStepsForDateRange(start, end, userId);
  return records[0] ?? {
    userId,
    stepCount: 0,
    source: "manual",
    date: toDateKey(now)
  };
}

export async function getStepsForDateRange(startDate: Date, endDate: Date, userId?: string): Promise<DailyStepRecord[]> {
  const days = eachDay(startDate, endDate);
  const nativeRecords = await readNativeSteps(days);
  const manualRecords = await loadManualSteps(days, userId);
  const manualByDate = new Map(manualRecords.map((record) => [record.date, record]));

  return days.map((day) => {
    const date = toDateKey(day);
    const nativeRecord = nativeRecords.find((record) => record.date === date);
    const manualRecord = manualByDate.get(date);

    if (nativeRecord && nativeRecord.stepCount > 0) {
      return nativeRecord;
    }

    return manualRecord ?? nativeRecord ?? {
      userId,
      stepCount: 0,
      source: "manual" as const,
      date
    };
  });
}

export async function syncStepsToSupabase(userId: string) {
  const today = await getTodaySteps(userId);
  return saveStepRecordToSupabase(userId, today.stepCount, today.source, today.date);
}

export async function handleManualEntry(steps: number, userId?: string, date = new Date()) {
  const safeSteps = Math.max(0, Math.round(steps));
  const dateKey = toDateKey(date);
  const record: DailyStepRecord = {
    userId,
    stepCount: safeSteps,
    source: "manual",
    date: dateKey,
    createdAt: new Date().toISOString()
  };

  await saveManualStepLocally(record);

  if (userId) {
    return saveStepRecordToSupabase(userId, safeSteps, "manual", dateKey);
  }

  return record;
}

export const healthService = {
  isHealthAvailable,
  isConnected,
  requestPermissions,
  getTodaySteps,
  getStepsForDateRange,
  syncStepsToSupabase,
  handleManualEntry
};

async function readNativeSteps(days: Date[]): Promise<DailyStepRecord[]> {
  const availability = await isHealthAvailable();
  if (!availability.available || availability.source === "manual") {
    return [];
  }

  try {
    const permission = await requestPermissions();
    if (!permission.granted) {
      return [];
    }

    const results = await Promise.all(
      days.map(async (day) => {
        const { start, end } = getLocalDayBounds(day);
        const native = availability.source === "healthkit"
          ? await readHealthKitSteps(start, end)
          : await readHealthConnectSteps(start, end);

        return {
          stepCount: native.steps,
          source: native.source,
          date: toDateKey(day)
        } satisfies DailyStepRecord;
      })
    );

    return results;
  } catch {
    return [];
  }
}

async function readHealthKitSteps(start: Date, end: Date): Promise<NativeReadResult> {
  const healthKit = getAppleHealthKit();
  if (!healthKit) {
    throw new Error("HealthKit is not available.");
  }

  await requestHealthKitPermission();

  if (typeof healthKit.queryStatisticsForQuantity !== "function") {
    return readLegacyHealthKitSteps(start, end);
  }

  const result = await healthKit.queryStatisticsForQuantity(
    "HKQuantityTypeIdentifierStepCount",
    ["cumulativeSum"],
    {
      filter: {
        startDate: start,
        endDate: end
      },
      unit: "count"
    }
  );
  const steps = Number(result?.sumQuantity?.quantity ?? result?.sumQuantity ?? 0);

  return { steps: Math.max(0, Math.round(steps)), source: "healthkit" };
}

async function requestHealthKitPermission() {
  const healthKit = getAppleHealthKit();
  if (!healthKit) {
    throw new Error("HealthKit is not available.");
  }

  if (typeof healthKit.requestAuthorization !== "function") {
    await requestLegacyHealthKitPermission();
    return;
  }

  if (typeof healthKit.isHealthDataAvailableAsync === "function") {
    const isAvailable = await healthKit.isHealthDataAvailableAsync();
    if (!isAvailable) {
      throw new Error("Health data is not available on this device.");
    }
  }

  await healthKit.requestAuthorization({
    toRead: ["HKQuantityTypeIdentifierStepCount"]
  });
}

async function readLegacyHealthKitSteps(start: Date, end: Date): Promise<NativeReadResult> {
  const healthKit = getAppleHealthKit();
  if (!healthKit) {
    throw new Error("HealthKit is not available.");
  }

  const steps = await new Promise<number>((resolve, reject) => {
    healthKit.getStepCount(
      {
        startDate: start.toISOString(),
        endDate: end.toISOString()
      },
      (error: unknown, result: { value?: number }) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(Math.max(0, Math.round(result?.value ?? 0)));
      }
    );
  });

  return { steps, source: "healthkit" };
}

async function requestLegacyHealthKitPermission() {
  const healthKit = getAppleHealthKit();
  if (!healthKit) {
    throw new Error("HealthKit is not available.");
  }

  await new Promise<void>((resolve, reject) => {
    const permissions = healthKit.Constants?.Permissions;
    healthKit.initHealthKit(
      {
        permissions: {
          read: [permissions?.Steps].filter(Boolean),
          write: []
        }
      },
      (error: unknown) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      }
    );
  });
}

async function readHealthConnectSteps(start: Date, end: Date): Promise<NativeReadResult> {
  const healthConnect = getHealthConnectModule();
  if (!healthConnect) {
    throw new Error("Health Connect is not available.");
  }

  await requestHealthConnectPermission();

  const response = typeof healthConnect.readRecords === "function"
    ? await healthConnect.readRecords("Steps", {
      timeRangeFilter: {
        operator: "between",
        startTime: start.toISOString(),
        endTime: end.toISOString()
      }
    })
    : await healthConnect.readRecordsAsync?.("Steps", {
    timeRangeFilter: {
      operator: "between",
      startTime: start.toISOString(),
      endTime: end.toISOString()
    }
  });
  const records = Array.isArray(response) ? response : response?.records ?? [];
  const steps = records.reduce((total: number, record: { count?: number }) => total + Number(record.count ?? 0), 0);

  return { steps: Math.max(0, Math.round(steps)), source: "healthconnect" };
}

async function requestHealthConnectPermission() {
  const healthConnect = getHealthConnectModule();
  if (!healthConnect) {
    throw new Error("Health Connect is not available.");
  }

  if (typeof healthConnect.initialize === "function") {
    await healthConnect.initialize();
  }

  if (typeof healthConnect.initializeAsync === "function") {
    await healthConnect.initializeAsync();
  }

  const permissions = [
    {
      accessType: "read",
      recordType: "Steps"
    }
  ];

  if (typeof healthConnect.requestPermission === "function") {
    await healthConnect.requestPermission(permissions);
    return;
  }

  if (typeof healthConnect.requestPermissionsAsync === "function") {
    await healthConnect.requestPermissionsAsync(permissions);
    return;
  }

  throw new Error("Health Connect permission API is not available.");
}

async function saveStepRecordToSupabase(userId: string, steps: number, source: StepSource, date: string) {
  if (!supabase) {
    return {
      userId,
      stepCount: steps,
      source,
      date
    } satisfies DailyStepRecord;
  }

  const { data, error } = await supabase
    .from("daily_steps")
    .upsert(
      {
        user_id: userId,
        step_count: Math.max(0, Math.round(steps)),
        source,
        date
      },
      { onConflict: "user_id,date,source" }
    )
    .select("*")
    .single<DailyStepsRow>();

  if (error) {
    throw error;
  }

  return mapDailyStepsRow(data);
}

async function loadManualSteps(days: Date[], userId?: string) {
  const localRecords = await loadLocalManualSteps();
  const dateKeys = days.map(toDateKey);
  const matchingLocal = localRecords.filter((record) => dateKeys.includes(record.date));

  if (!userId || !supabase) {
    return matchingLocal;
  }

  const { data, error } = await supabase
    .from("daily_steps")
    .select("*")
    .eq("user_id", userId)
    .in("date", dateKeys)
    .order("created_at", { ascending: false })
    .returns<DailyStepsRow[]>();

  if (error) {
    return matchingLocal;
  }

  const remoteRecords = data.map(mapDailyStepsRow);
  const merged = new Map<string, DailyStepRecord>();
  [...matchingLocal, ...remoteRecords].forEach((record) => merged.set(`${record.date}:${record.source}`, record));

  return Array.from(merged.values());
}

async function saveManualStepLocally(record: DailyStepRecord) {
  const records = await loadLocalManualSteps();
  const nextRecords = [
    record,
    ...records.filter((item) => !(item.date === record.date && item.source === "manual"))
  ].slice(0, 90);

  await AsyncStorage.setItem(manualStepsKey, JSON.stringify(nextRecords));
}

async function loadLocalManualSteps() {
  const stored = await AsyncStorage.getItem(manualStepsKey);
  if (!stored) {
    return [];
  }

  try {
    return JSON.parse(stored) as DailyStepRecord[];
  } catch {
    return [];
  }
}

function getAppleHealthKit(): any | undefined {
  if (Platform.OS !== "ios") {
    return undefined;
  }

  try {
    const module = loadOptionalNativeModule("expo-healthkit") as { default?: unknown } | undefined;
    return module?.default ?? module;
  } catch {
    try {
      const module = loadOptionalNativeModule("@kingstinct/react-native-healthkit") as { default?: unknown } | undefined;
      return module?.default ?? module;
    } catch {
      try {
        const module = loadOptionalNativeModule("react-native-health") as { default?: unknown } | undefined;
        return module?.default ?? module;
      } catch {
        return undefined;
      }
    }
  }
}

function getHealthConnectModule(): any | undefined {
  if (Platform.OS !== "android") {
    return undefined;
  }

  if (!hasHealthConnectNativeModule()) {
    return undefined;
  }

  return loadOptionalNativeModule("react-native-health-connect");
}

function loadOptionalNativeModule(moduleName: string) {
  if (Platform.OS === "web" || !nativeRequire) {
    return undefined;
  }

  try {
    return nativeRequire(moduleName);
  } catch {
    return undefined;
  }
}

function hasHealthConnectNativeModule() {
  return Object.keys(NativeModules ?? {}).some((moduleName) => moduleName.toLowerCase().includes("healthconnect"));
}

function mapDailyStepsRow(row: DailyStepsRow): DailyStepRecord {
  return {
    id: row.id,
    userId: row.user_id,
    stepCount: row.step_count,
    source: row.source,
    date: row.date,
    createdAt: row.created_at
  };
}

function getLocalDayBounds(now: Date) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(start.getDate() + 1);

  return { start, end };
}

function eachDay(startDate: Date, endDate: Date) {
  const days: Date[] = [];
  const current = new Date(startDate);
  current.setHours(0, 0, 0, 0);

  const end = new Date(endDate);
  end.setHours(0, 0, 0, 0);

  while (current < end) {
    days.push(new Date(current));
    current.setDate(current.getDate() + 1);
  }

  return days;
}

function toDateKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}
