import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Calendar from "expo-calendar/legacy";
import { Platform } from "react-native";

import type { FoodLog } from "./foodLogsRepository";
import type { WorkoutLog } from "./workoutsRepository";
import i18n from "../i18n";
import { formatLocalizedDate, formatLocalizedNumber } from "../utils/localeFormat";
import { localizeWorkoutGoal } from "../utils/workoutLocalization";

export type CalendarSyncStatus = {
  supported: boolean;
  permissionStatus: "granted" | "denied" | "undetermined" | "unavailable";
  syncedEventCount: number;
  lastSyncedAt?: string;
  message: string;
};

export type PlannedCalendarEvent = {
  title: string;
  notes?: string | null;
  scheduled_date: string;
  start_time?: string | null;
  starts_at?: string | null;
};

const fitaiCalendarTitle = "Peefit";
const syncedEventIdsKey = "fitai:calendar:eventIds";
const lastSyncedAtKey = "fitai:calendar:lastSyncedAt";

export async function getCalendarSyncStatus(): Promise<CalendarSyncStatus> {
  if (Platform.OS === "web") {
    return {
      supported: false,
      permissionStatus: "unavailable",
      syncedEventCount: 0,
      message: i18n.t("calendar.browserPreviewMessage")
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
      message: i18n.t("calendar.syncUnavailable")
    };
  }
}

export async function syncActivityToDeviceCalendar(input: {
  foodLogs: FoodLog[];
  workouts: WorkoutLog[];
  plannedEvents?: PlannedCalendarEvent[];
}): Promise<CalendarSyncStatus> {
  if (Platform.OS === "web") {
    return getCalendarSyncStatus();
  }

  const eventInputs = buildCalendarEventInputs(input);

  try {
    const permissions = await Calendar.requestCalendarPermissionsAsync();
    if (permissions.status !== "granted") {
      return {
        supported: true,
        permissionStatus: permissions.status,
        syncedEventCount: 0,
        message: permissions.status === "denied"
          ? i18n.t("calendar.accessBlocked")
          : i18n.t("calendar.permissionNeeded")
      };
    }

    if (!eventInputs.length) {
      return {
        supported: true,
        permissionStatus: "granted",
        syncedEventCount: 0,
        message: i18n.t("calendar.noActivityToSync")
      };
    }

    await clearSyncedCalendarEvents();

    const calendarId = await getOrCreatePeefitCalendar();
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
      message: i18n.t("calendar.eventsSynced", { count: formatLocalizedNumber(eventIds.length, i18n.language) })
    };
  } catch {
    return {
      supported: false,
      permissionStatus: "unavailable",
      syncedEventCount: 0,
      message: i18n.t("calendar.syncFailed")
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
    message: i18n.t("calendar.syncedEventsRemoved")
  };
}

async function getOrCreatePeefitCalendar() {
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
    ownerAccount: "Peefit",
    source: defaultSource,
    sourceId: defaultSource?.id,
    type: Calendar.CalendarType.LOCAL,
    accessLevel: Calendar.CalendarAccessLevel.OWNER
  });
}

function buildCalendarEventInputs(input: { foodLogs: FoodLog[]; workouts: WorkoutLog[]; plannedEvents?: PlannedCalendarEvent[] }) {
  const workoutEvents = input.workouts.map((workout) => {
    const startDate = new Date(workout.completedAt);
    const endDate = new Date(startDate.getTime() + Math.max(workout.durationMinutes ?? 30, 15) * 60000);

    return {
      title: `Peefit Workout: ${workout.routineTitle}`,
      notes: [
        workout.goal ? i18n.t("calendar.eventGoalNote", { goal: localizeWorkoutGoal(i18n.language, workout.goal) }) : undefined,
        i18n.t("common.minutesLong", { count: formatLocalizedNumber(workout.durationMinutes ?? 0, i18n.language) }),
        i18n.t("calendar.syncedFromPeefit")
      ].filter(Boolean).join("\n"),
      startDate,
      endDate
    };
  });

  const foodEvents = input.foodLogs.map((food) => {
    const startDate = new Date(food.loggedAt);
    const endDate = new Date(startDate.getTime() + 15 * 60000);

    return {
      title: `Peefit ${food.mealType}: ${food.foodName}`,
      notes: [
        i18n.t("calendar.eventCaloriesNote", { calories: formatLocalizedNumber(food.calories, i18n.language) }),
        i18n.t("calendar.eventMacrosNote", {
          protein: formatLocalizedNumber(food.proteinG, i18n.language),
          carbs: formatLocalizedNumber(food.carbsG, i18n.language),
          fat: formatLocalizedNumber(food.fatG, i18n.language)
        }),
        food.servingLabel,
        i18n.t("calendar.syncedFromPeefit")
      ].filter(Boolean).join("\n"),
      startDate,
      endDate
    };
  });

  const plannedEvents = (input.plannedEvents ?? []).map((event) => {
    const startDate = event.starts_at ? new Date(event.starts_at) : new Date(`${event.scheduled_date}T${event.start_time ?? "08:00"}:00`);
    const endDate = new Date(startDate.getTime() + 30 * 60000);
    return {
      title: `Peefit: ${event.title}`,
      notes: [event.notes, i18n.t("calendar.syncedFromPeefit")].filter(Boolean).join("\n"),
      startDate,
      endDate
    };
  });

  return [...workoutEvents, ...foodEvents, ...plannedEvents].sort((left, right) => left.startDate.getTime() - right.startDate.getTime());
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
    return i18n.t("calendar.statusSynced", {
      count: formatLocalizedNumber(eventCount, i18n.language),
      time: formatCalendarSyncTime(lastSyncedAt)
    });
  }

  if (permissionStatus === "granted") {
    return i18n.t("calendar.accessAllowed");
  }

  if (permissionStatus === "denied") {
    return i18n.t("calendar.accessBlocked");
  }

  return i18n.t("calendar.permissionNotRequested");
}

function formatCalendarSyncTime(value: string) {
  return formatLocalizedDate(new Date(value), i18n.language, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}
