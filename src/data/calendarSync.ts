import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Calendar from "expo-calendar/legacy";
import { Platform } from "react-native";

import type { FoodLog } from "./foodLogsRepository";
import type { WorkoutLog } from "./workoutsRepository";

export type CalendarSyncStatus = {
  supported: boolean;
  permissionStatus: "granted" | "denied" | "undetermined" | "unavailable";
  syncedEventCount: number;
  lastSyncedAt?: string;
  message: string;
};

const fitaiCalendarTitle = "FitAI";
const syncedEventIdsKey = "fitai:calendar:eventIds";
const lastSyncedAtKey = "fitai:calendar:lastSyncedAt";

export async function getCalendarSyncStatus(): Promise<CalendarSyncStatus> {
  if (Platform.OS === "web") {
    return {
      supported: false,
      permissionStatus: "unavailable",
      syncedEventCount: 0,
      message: "Browser preview cannot access your device calendar. Calendar sync can be tested from a phone development build."
    };
  }

  try {
    const permissions = await Calendar.getCalendarPermissionsAsync();
    const [eventIds, lastSyncedAt] = await Promise.all([
      loadSyncedEventIds(),
      AsyncStorage.getItem(lastSyncedAtKey)
    ]);

    return {
      supported: true,
      permissionStatus: permissions.status,
      syncedEventCount: eventIds.length,
      lastSyncedAt: lastSyncedAt ?? undefined,
      message: buildCalendarStatusMessage(permissions.status, eventIds.length, lastSyncedAt ?? undefined)
    };
  } catch {
    return {
      supported: false,
      permissionStatus: "unavailable",
      syncedEventCount: 0,
      message: "Calendar sync is not available in this runtime."
    };
  }
}

export async function syncActivityToDeviceCalendar(input: {
  foodLogs: FoodLog[];
  workouts: WorkoutLog[];
}): Promise<CalendarSyncStatus> {
  if (Platform.OS === "web") {
    return getCalendarSyncStatus();
  }

  const eventInputs = buildCalendarEventInputs(input);

  if (!eventInputs.length) {
    return {
      supported: true,
      permissionStatus: "undetermined",
      syncedEventCount: 0,
      message: "No activity is available to sync yet. Add food or workout logs first."
    };
  }

  try {
    await clearSyncedCalendarEvents();

    const permissions = await Calendar.requestCalendarPermissionsAsync();
    if (permissions.status !== "granted") {
      return {
        supported: true,
        permissionStatus: permissions.status,
        syncedEventCount: 0,
        message: permissions.status === "denied"
          ? "Calendar access is blocked for FitAI. Enable it in device settings to sync activity."
          : "Calendar permission is needed before FitAI can sync activity."
      };
    }

    const calendarId = await getOrCreateFitAICalendar();
    const eventIds = await Promise.all(
      eventInputs.map((event) =>
        Calendar.createEventAsync(calendarId, {
          title: event.title,
          notes: event.notes,
          startDate: event.startDate,
          endDate: event.endDate,
          allDay: false,
          availability: Calendar.Availability.BUSY,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
        })
      )
    );
    const lastSyncedAt = new Date().toISOString();

    await Promise.all([
      saveSyncedEventIds(eventIds),
      AsyncStorage.setItem(lastSyncedAtKey, lastSyncedAt)
    ]);

    return {
      supported: true,
      permissionStatus: "granted",
      syncedEventCount: eventIds.length,
      lastSyncedAt,
      message: `${eventIds.length} FitAI event${eventIds.length === 1 ? "" : "s"} synced to your device calendar.`
    };
  } catch {
    return {
      supported: false,
      permissionStatus: "unavailable",
      syncedEventCount: 0,
      message: "FitAI could not sync your device calendar from this runtime."
    };
  }
}

export async function clearSyncedCalendarEvents(): Promise<CalendarSyncStatus> {
  if (Platform.OS === "web") {
    return getCalendarSyncStatus();
  }

  const eventIds = await loadSyncedEventIds();

  await Promise.all(
    eventIds.map((eventId) =>
      Calendar.deleteEventAsync(eventId).catch(() => undefined)
    )
  );
  await Promise.all([
    saveSyncedEventIds([]),
    AsyncStorage.removeItem(lastSyncedAtKey)
  ]);

  const permissions = await Calendar.getCalendarPermissionsAsync();

  return {
    supported: true,
    permissionStatus: permissions.status,
    syncedEventCount: 0,
    message: "FitAI synced calendar events have been removed from this device."
  };
}

async function getOrCreateFitAICalendar() {
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  const existingCalendar = calendars.find((calendar) => calendar.title === fitaiCalendarTitle && calendar.allowsModifications);

  if (existingCalendar) {
    return existingCalendar.id;
  }

  const defaultSource = Platform.OS === "ios"
    ? calendars.find((calendar) => calendar.source?.type === Calendar.SourceType.LOCAL)?.source ?? calendars[0]?.source
    : {
        isLocalAccount: true,
        name: fitaiCalendarTitle,
        type: Calendar.SourceType.LOCAL
      };

  return Calendar.createCalendarAsync({
    title: fitaiCalendarTitle,
    color: "#006b5f",
    entityType: Calendar.EntityTypes.EVENT,
    name: fitaiCalendarTitle,
    ownerAccount: "FitAI",
    source: defaultSource,
    sourceId: defaultSource?.id,
    type: Calendar.CalendarType.LOCAL,
    accessLevel: Calendar.CalendarAccessLevel.OWNER
  });
}

function buildCalendarEventInputs(input: { foodLogs: FoodLog[]; workouts: WorkoutLog[] }) {
  const workoutEvents = input.workouts.map((workout) => {
    const startDate = new Date(workout.completedAt);
    const endDate = new Date(startDate.getTime() + Math.max(workout.durationMinutes ?? 30, 15) * 60000);

    return {
      title: `FitAI Workout: ${workout.routineTitle}`,
      notes: [
        workout.goal ? `Goal: ${workout.goal}` : undefined,
        `${workout.durationMinutes ?? 0} minutes`,
        "Synced from FitAI."
      ].filter(Boolean).join("\n"),
      startDate,
      endDate
    };
  });

  const foodEvents = input.foodLogs.map((food) => {
    const startDate = new Date(food.loggedAt);
    const endDate = new Date(startDate.getTime() + 15 * 60000);

    return {
      title: `FitAI ${food.mealType}: ${food.foodName}`,
      notes: [
        `${food.calories} kcal`,
        `${food.proteinG}g protein, ${food.carbsG}g carbs, ${food.fatG}g fat`,
        food.servingLabel,
        "Synced from FitAI."
      ].filter(Boolean).join("\n"),
      startDate,
      endDate
    };
  });

  return [...workoutEvents, ...foodEvents].sort((left, right) => left.startDate.getTime() - right.startDate.getTime());
}

async function loadSyncedEventIds() {
  const storedIds = await AsyncStorage.getItem(syncedEventIdsKey);
  if (!storedIds) {
    return [];
  }

  try {
    const parsedIds = JSON.parse(storedIds);
    return Array.isArray(parsedIds) ? parsedIds.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

async function saveSyncedEventIds(eventIds: string[]) {
  await AsyncStorage.setItem(syncedEventIdsKey, JSON.stringify(eventIds));
}

function buildCalendarStatusMessage(
  permissionStatus: CalendarSyncStatus["permissionStatus"],
  eventCount: number,
  lastSyncedAt?: string
) {
  if (permissionStatus === "granted" && eventCount > 0 && lastSyncedAt) {
    return `${eventCount} FitAI event${eventCount === 1 ? "" : "s"} synced. Last sync: ${formatCalendarSyncTime(lastSyncedAt)}.`;
  }

  if (permissionStatus === "granted") {
    return "Calendar access is allowed. Sync this week to create FitAI events.";
  }

  if (permissionStatus === "denied") {
    return "Calendar access is blocked for FitAI. Enable it in device settings to sync activity.";
  }

  return "Calendar permission has not been requested yet.";
}

function formatCalendarSyncTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}
