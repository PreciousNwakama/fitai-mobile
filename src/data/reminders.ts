import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

import type { AppPreferences } from "./preferences";
import {
  cancelAllNotifications,
  getPermissionStatus,
  scheduleDailyStepReminder,
  scheduleMealReminder,
  scheduleWorkoutReminder,
  setupNotifications
} from "../services/NotificationService";

export type LocalReminderStatus = {
  supported: boolean;
  permissionStatus: "granted" | "denied" | "undetermined" | "unavailable";
  scheduledCount: number;
  message: string;
};

const reminderIdsKey = "fitai:localReminderIds";

export function configureLocalNotificationPresentation() {
  void setupNotifications();
}

export async function getLocalReminderStatus(): Promise<LocalReminderStatus> {
  if (Platform.OS === "web") {
    return {
      supported: false,
      permissionStatus: "unavailable",
      scheduledCount: 0,
      message: "Browser preview can save reminder preferences, but local push notifications must be tested on a device."
    };
  }

  try {
    const scheduledIds = await loadReminderIds();
    const permissions = await getPermissionStatus();

    return {
      supported: true,
      permissionStatus: permissions.status,
      scheduledCount: scheduledIds.length,
      message: buildStatusMessage(permissions.status, scheduledIds.length)
    };
  } catch {
    return {
      supported: false,
      permissionStatus: "unavailable",
      scheduledCount: 0,
      message: "Local reminders are not available in this runtime. A development build may be needed for full notification testing."
    };
  }
}

export async function syncLocalReminders(
  preferences: AppPreferences,
  options: { requestPermission?: boolean; userId?: string; stepGoal?: number } = {}
): Promise<LocalReminderStatus> {
  if (Platform.OS === "web") {
    return getLocalReminderStatus();
  }

  try {
    await cancelLocalReminders();

    const activeReminderCount = [
      preferences.dailyStepReminders,
      preferences.workoutReminders,
      preferences.mealReminders
    ].filter(Boolean).length;

    if (!activeReminderCount) {
      return {
        supported: true,
        permissionStatus: "undetermined",
        scheduledCount: 0,
        message: "No reminders are selected. Turn on a reminder to schedule it."
      };
    }

    const permissions = options.requestPermission
      ? await setupNotifications()
      : await getPermissionStatus();

    if (!permissions.granted) {
      return {
        supported: true,
        permissionStatus: permissions.status,
        scheduledCount: 0,
        message: permissions.status === "denied"
          ? "Notifications are blocked for Peefit. Enable them in device settings to receive reminders."
          : "Notification permission is needed before Peefit can schedule reminders."
      };
    }

    const scheduleResults = await Promise.all([
      preferences.dailyStepReminders
        ? scheduleDailyStepReminder({
          userId: options.userId,
          goal: options.stepGoal,
          time: "21:00"
        })
        : undefined,
      preferences.mealReminders ? scheduleMealReminder(preferences.mealReminderTime) : undefined,
      preferences.workoutReminders ? scheduleWorkoutReminder(preferences.workoutReminderTime) : undefined
    ]);
    const scheduledIds = scheduleResults
      .map((result) => result?.identifier)
      .filter((identifier): identifier is string => Boolean(identifier));

    await saveReminderIds(scheduledIds);

    return {
      supported: true,
      permissionStatus: "granted",
      scheduledCount: scheduledIds.length,
      message: `${scheduledIds.length} local reminder${scheduledIds.length === 1 ? "" : "s"} scheduled on this device.`
    };
  } catch {
    return {
      supported: false,
      permissionStatus: "unavailable",
      scheduledCount: 0,
      message: "Peefit could not schedule reminders in this runtime. Try again from a development build or physical device."
    };
  }
}

export async function cancelLocalReminders(): Promise<LocalReminderStatus> {
  if (Platform.OS === "web") {
    return getLocalReminderStatus();
  }

  await cancelAllNotifications();
  await saveReminderIds([]);

  const permissions = await getPermissionStatus();

  return {
    supported: true,
    permissionStatus: permissions.status,
    scheduledCount: 0,
    message: "Peefit local reminders have been canceled on this device."
  };
}

async function loadReminderIds() {
  const storedIds = await AsyncStorage.getItem(reminderIdsKey);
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

async function saveReminderIds(ids: string[]) {
  await AsyncStorage.setItem(reminderIdsKey, JSON.stringify(ids));
}

function buildStatusMessage(permissionStatus: LocalReminderStatus["permissionStatus"], scheduledCount: number) {
  if (permissionStatus === "granted" && scheduledCount > 0) {
    return `${scheduledCount} local reminder${scheduledCount === 1 ? "" : "s"} scheduled on this device.`;
  }

  if (permissionStatus === "granted") {
    return "Notifications are allowed. Sync reminders to schedule your selected preferences.";
  }

  if (permissionStatus === "denied") {
    return "Notifications are blocked for Peefit. Enable them in device settings to receive reminders.";
  }

  return "Notification permission has not been requested yet.";
}
