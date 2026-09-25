import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Calendar from "expo-calendar/legacy";
import { Platform } from "react-native";

import i18n from "../i18n";
import { formatLocalizedNumber } from "../utils/localeFormat";

export type PeefitCalendarEvent = {
  id?: string;
  nativeEventId?: string;
  title: string;
  description?: string;
  notes?: string;
  startDate?: Date | string;
  endDate?: Date | string;
  scheduledDate?: Date | string;
  startTime?: string;
  endTime?: string;
  allDay?: boolean;
  metadata?: Record<string, unknown>;
};

export type CalendarPermissionResult = {
  granted: boolean;
  status: "granted" | "denied" | "undetermined" | "unavailable";
  message: string;
};

export type CalendarSyncResult = {
  success: boolean;
  nativeEventId?: string;
  syncedCount?: number;
  failedCount?: number;
  message: string;
};

const fitaiCalendarTitle = "Peefit";
const syncedEventMapKey = "fitai:calendar:syncedEventMap";

export async function requestCalendarPermission(): Promise<CalendarPermissionResult> {
  if (Platform.OS === "web") {
    return {
      granted: false,
      status: "unavailable",
      message: i18n.t("calendar.browserNativeCalendarMessage")
    };
  }

  try {
    const current = await Calendar.getCalendarPermissionsAsync();
    if (current.status === "granted") {
      return {
        granted: true,
        status: "granted",
        message: i18n.t("calendar.permissionAlreadyGranted")
      };
    }

    const next = await Calendar.requestCalendarPermissionsAsync();
    return {
      granted: next.status === "granted",
      status: normalizeCalendarStatus(next.status),
      message: next.status === "granted"
        ? i18n.t("calendar.permissionGranted")
        : i18n.t("calendar.permissionNeeded")
    };
  } catch {
    return {
      granted: false,
      status: "unavailable",
      message: i18n.t("calendar.permissionCheckFailed")
    };
  }
}

export async function syncEventToNative(event: PeefitCalendarEvent): Promise<CalendarSyncResult> {
  const permission = await requestCalendarPermission();
  if (!permission.granted) {
    return {
      success: false,
      message: permission.message
    };
  }

  try {
    const calendarId = await getOrCreatePeefitCalendar();
    const nativeEventId = await Calendar.createEventAsync(calendarId, toCalendarEventInput(event));
    await saveSyncedEventId(event.id ?? nativeEventId, nativeEventId);

    return {
      success: true,
      nativeEventId,
      message: i18n.t("calendar.singleEventSynced")
    };
  } catch {
    return {
      success: false,
      message: i18n.t("calendar.singleEventSyncFailed")
    };
  }
}

export async function syncAllEventsToNative(events: PeefitCalendarEvent[]): Promise<CalendarSyncResult> {
  if (!events.length) {
    return {
      success: true,
      syncedCount: 0,
      failedCount: 0,
      message: i18n.t("calendar.noEventsToSync")
    };
  }

  const permission = await requestCalendarPermission();
  if (!permission.granted) {
    return {
      success: false,
      syncedCount: 0,
      failedCount: events.length,
      message: permission.message
    };
  }

  const results = await Promise.all(events.map((event) => syncEventToNative(event)));
  const syncedCount = results.filter((result) => result.success).length;
  const failedCount = results.length - syncedCount;

  return {
    success: failedCount === 0,
    syncedCount,
    failedCount,
    message: i18n.t("calendar.bulkEventsSynced", {
      synced: formatLocalizedNumber(syncedCount, i18n.language),
      failed: formatLocalizedNumber(failedCount, i18n.language)
    })
  };
}

export async function removeEventFromNative(eventId: string): Promise<CalendarSyncResult> {
  if (Platform.OS === "web") {
    return {
      success: false,
      message: i18n.t("calendar.browserCannotRemoveEvents")
    };
  }

  const eventMap = await loadSyncedEventMap();
  const nativeEventId = eventMap[eventId] ?? eventId;

  try {
    await Calendar.deleteEventAsync(nativeEventId);
    delete eventMap[eventId];
    await saveSyncedEventMap(eventMap);

    return {
      success: true,
      nativeEventId,
      message: i18n.t("calendar.singleEventRemoved")
    };
  } catch {
    return {
      success: false,
      nativeEventId,
      message: i18n.t("calendar.singleEventRemoveFailed")
    };
  }
}

export const calendarSyncService = {
  requestCalendarPermission,
  syncEventToNative,
  syncAllEventsToNative,
  removeEventFromNative
};

async function getOrCreatePeefitCalendar() {
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  const existingCalendar = calendars.find((calendar) => calendar.title === fitaiCalendarTitle && calendar.allowsModifications);

  if (existingCalendar) {
    return existingCalendar.id;
  }

  const fallbackSource = calendars[0]?.source;
  const source = Platform.OS === "ios"
    ? calendars.find((calendar) => calendar.source?.type === Calendar.SourceType.LOCAL)?.source ?? fallbackSource
    : {
        isLocalAccount: true,
        name: fitaiCalendarTitle,
        type: Calendar.SourceType.LOCAL
      };

  return Calendar.createCalendarAsync({
    title: fitaiCalendarTitle,
    color: "#6c3ce1",
    entityType: Calendar.EntityTypes.EVENT,
    name: fitaiCalendarTitle,
    ownerAccount: "Peefit",
    source,
    sourceId: source?.id,
    type: Calendar.CalendarType.LOCAL,
    accessLevel: Calendar.CalendarAccessLevel.OWNER
  });
}

function toCalendarEventInput(event: PeefitCalendarEvent): Omit<Partial<Calendar.Event>, "id" | "organizer"> {
  const startDate = resolveStartDate(event);
  const endDate = resolveEndDate(event, startDate);

  return {
    title: event.title,
    notes: event.notes ?? event.description ?? "",
    startDate,
    endDate,
    allDay: event.allDay ?? false,
    availability: Calendar.Availability.BUSY,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
  };
}

function resolveStartDate(event: PeefitCalendarEvent) {
  if (event.startDate) {
    return new Date(event.startDate);
  }

  if (event.scheduledDate) {
    const date = new Date(event.scheduledDate);
    const [hours, minutes] = parseTime(event.startTime ?? "09:00");
    date.setHours(hours, minutes, 0, 0);
    return date;
  }

  return new Date();
}

function resolveEndDate(event: PeefitCalendarEvent, startDate: Date) {
  if (event.endDate) {
    return new Date(event.endDate);
  }

  const endDate = new Date(startDate);
  if (event.endTime) {
    const [hours, minutes] = parseTime(event.endTime);
    endDate.setHours(hours, minutes, 0, 0);
  } else {
    endDate.setMinutes(endDate.getMinutes() + 45);
  }

  return endDate <= startDate ? new Date(startDate.getTime() + 45 * 60000) : endDate;
}

function parseTime(value: string) {
  const [hours = "9", minutes = "0"] = value.split(":");
  return [Number.parseInt(hours, 10) || 9, Number.parseInt(minutes, 10) || 0] as const;
}

async function saveSyncedEventId(eventId: string, nativeEventId: string) {
  const eventMap = await loadSyncedEventMap();
  eventMap[eventId] = nativeEventId;
  await saveSyncedEventMap(eventMap);
}

async function loadSyncedEventMap() {
  const stored = await AsyncStorage.getItem(syncedEventMapKey);
  if (!stored) {
    return {} as Record<string, string>;
  }

  try {
    const parsed = JSON.parse(stored);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, string> : {};
  } catch {
    return {};
  }
}

async function saveSyncedEventMap(eventMap: Record<string, string>) {
  await AsyncStorage.setItem(syncedEventMapKey, JSON.stringify(eventMap));
}

function normalizeCalendarStatus(status: string): CalendarPermissionResult["status"] {
  if (status === "granted" || status === "denied" || status === "undetermined") {
    return status;
  }

  return "unavailable";
}
