import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { getQuoteOfTheDay } from "../data/quotes";
import { getTodaySteps } from "./HealthService";

export type NotificationPermissionResult = {
  granted: boolean;
  status: "granted" | "denied" | "undetermined" | "unavailable";
  message: string;
};

export type NotificationSetupResult = NotificationPermissionResult & {
  pushToken?: string;
};

export type ScheduledNotificationResult = {
  scheduled: boolean;
  identifier?: string;
  message: string;
};

export type ReminderTime = string | { hour: number; minute: number };

const notificationIdsKey = "fitai:notificationIds";
const notificationChannelId = "fitai-reminders";

export function buildDailyStepRecap(steps: number, goal: number) {
  const safeSteps = Math.max(0, Math.round(steps));
  const safeGoal = Math.max(1, Math.round(goal));

  if (safeSteps >= safeGoal) {
    return `Amazing! You hit your step goal today! ${safeSteps.toLocaleString()} steps - keep it up!`;
  }

  const remainingSteps = safeGoal - safeSteps;
  return `You're ${remainingSteps.toLocaleString()} steps away from your goal! A quick walk could get you there!`;
}

export async function getPermissionStatus(): Promise<NotificationPermissionResult> {
  if (Platform.OS === "web") {
    return {
      granted: false,
      status: "unavailable",
      message: "Browser preview can save notification preferences, but local notifications must be tested on a device."
    };
  }

  try {
    const current = await Notifications.getPermissionsAsync();
    const status = getNotificationPermissionStatus(current);
    return {
      granted: status === "granted",
      status,
      message: status === "granted"
        ? "Notification permission is granted."
        : "Notification permission has not been granted yet."
    };
  } catch {
    return {
      granted: false,
      status: "unavailable",
      message: "Notification permissions are not available in this runtime."
    };
  }
}

export async function requestPermissions(): Promise<NotificationPermissionResult> {
  if (Platform.OS === "web") {
    return {
      granted: false,
      status: "unavailable",
      message: "Browser preview can save notification preferences, but local notifications must be tested on a device."
    };
  }

  try {
    const current = await Notifications.getPermissionsAsync();
    if (getNotificationPermissionStatus(current) === "granted") {
      return {
        granted: true,
        status: "granted",
        message: "Notification permission is already granted."
      };
    }

    const next = await Notifications.requestPermissionsAsync();
    const status = getNotificationPermissionStatus(next);
    return {
      granted: status === "granted",
      status,
      message: status === "granted"
        ? "Notification permission granted."
        : "Notification permission is needed before FitAI can schedule reminders."
    };
  } catch {
    return {
      granted: false,
      status: "unavailable",
      message: "Notification permissions are not available in this runtime."
    };
  }
}

export async function setupNotifications(): Promise<NotificationSetupResult> {
  if (Platform.OS === "web") {
    return {
      granted: false,
      status: "unavailable",
      message: "Browser preview can save notification preferences, but local notifications must be tested on a device."
    };
  }

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false
    })
  });

  await ensureAndroidNotificationChannel();

  const permission = await requestPermissions();
  if (!permission.granted) {
    return permission;
  }

  const pushToken = await getPushToken();
  return {
    ...permission,
    pushToken,
    message: pushToken
      ? "Notifications are ready and a push token was created."
      : "Local notifications are ready. Push token creation will be retried from a device build."
  };
}

export async function scheduleDailyStepReminder(options: {
  userId?: string;
  goal?: number;
  time?: ReminderTime;
} = {}): Promise<ScheduledNotificationResult> {
  const setup = await setupNotifications();
  if (!setup.granted) {
    return { scheduled: false, message: setup.message };
  }

  try {
    const { hour, minute } = parseReminderTime(options.time ?? "21:00");
    const stepRecord = await getTodaySteps(options.userId);
    const body = buildDailyStepRecap(stepRecord.stepCount, options.goal ?? 10000);
    const identifier = await Notifications.scheduleNotificationAsync({
      content: {
        title: "FitAI step recap",
        body,
        data: {
          fitaiReminder: "dailyStepRecap"
        }
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        channelId: notificationChannelId,
        hour,
        minute
      }
    });

    await rememberNotificationId(identifier);
    return {
      scheduled: true,
      identifier,
      message: `Daily step recap scheduled for ${formatReminderTime(hour, minute)}.`
    };
  } catch {
    return {
      scheduled: false,
      message: "FitAI could not schedule the daily step reminder in this runtime."
    };
  }
}

export async function scheduleMealReminder(time: ReminderTime): Promise<ScheduledNotificationResult> {
  return scheduleSimpleReminder({
    time,
    title: "Meal reminder",
    body: "Don't forget to log your meal! What are you eating today?",
    reminderKey: "mealReminder"
  });
}

export async function scheduleWorkoutReminder(time: ReminderTime): Promise<ScheduledNotificationResult> {
  return scheduleSimpleReminder({
    time,
    title: "Workout reminder",
    body: "Ready for your workout? Let's get moving!",
    reminderKey: "workoutReminder"
  });
}

export async function scheduleQuoteOfTheDay(time: ReminderTime = "09:00"): Promise<ScheduledNotificationResult> {
  const quote = getQuoteOfTheDay();
  return scheduleSimpleReminder({
    time,
    title: "FitAI Quote of the Day",
    body: `"${quote.text}" - ${quote.author}`,
    reminderKey: `quoteOfTheDay:${quote.id}`
  });
}

export async function cancelAllNotifications() {
  if (Platform.OS === "web") {
    await saveNotificationIds([]);
    return {
      canceled: false,
      message: "Browser preview has no native scheduled notifications to cancel."
    };
  }

  await Notifications.cancelAllScheduledNotificationsAsync();
  await saveNotificationIds([]);
  return {
    canceled: true,
    message: "All FitAI scheduled notifications have been canceled."
  };
}

async function scheduleSimpleReminder({
  time,
  title,
  body,
  reminderKey
}: {
  time: ReminderTime;
  title: string;
  body: string;
  reminderKey: string;
}): Promise<ScheduledNotificationResult> {
  const setup = await setupNotifications();
  if (!setup.granted) {
    return { scheduled: false, message: setup.message };
  }

  try {
    const { hour, minute } = parseReminderTime(time);
    const identifier = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: {
          fitaiReminder: reminderKey
        }
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        channelId: notificationChannelId,
        hour,
        minute
      }
    });

    await rememberNotificationId(identifier);
    return {
      scheduled: true,
      identifier,
      message: `${title} scheduled for ${formatReminderTime(hour, minute)}.`
    };
  } catch {
    return {
      scheduled: false,
      message: `FitAI could not schedule ${title.toLowerCase()} in this runtime.`
    };
  }
}

async function ensureAndroidNotificationChannel() {
  if (Platform.OS !== "android") {
    return;
  }

  await Notifications.setNotificationChannelAsync(notificationChannelId, {
    name: "FitAI reminders",
    importance: Notifications.AndroidImportance.DEFAULT,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#6c3ce1"
  });
}

async function getPushToken() {
  try {
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;

    const token = projectId
      ? await Notifications.getExpoPushTokenAsync({ projectId })
      : await Notifications.getExpoPushTokenAsync();

    return token.data;
  } catch {
    return undefined;
  }
}

function parseReminderTime(time: ReminderTime) {
  if (typeof time !== "string") {
    return normalizeTimeParts(time.hour, time.minute);
  }

  const [hour = "9", minute = "0"] = time.split(":");
  return normalizeTimeParts(Number.parseInt(hour, 10), Number.parseInt(minute, 10));
}

function normalizeTimeParts(hour: number, minute: number) {
  return {
    hour: clamp(Number.isFinite(hour) ? hour : 9, 0, 23),
    minute: clamp(Number.isFinite(minute) ? minute : 0, 0, 59)
  };
}

function formatReminderTime(hour: number, minute: number) {
  return `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function getNotificationPermissionStatus(permission: Notifications.NotificationPermissionsStatus): NotificationPermissionResult["status"] {
  const permissionDetails = permission as {
    status?: string;
    granted?: boolean;
    canAskAgain?: boolean;
    ios?: { status?: number };
  };

  if (permissionDetails.granted || permissionDetails.status === "granted" || permissionDetails.ios?.status === 2 || permissionDetails.ios?.status === 3 || permissionDetails.ios?.status === 4) {
    return "granted";
  }

  if (permissionDetails.status === "denied" || permissionDetails.ios?.status === 1 || permissionDetails.canAskAgain === false) {
    return "denied";
  }

  return "undetermined";
}

async function rememberNotificationId(identifier: string) {
  const ids = await loadNotificationIds();
  await saveNotificationIds([...ids.filter((id) => id !== identifier), identifier]);
}

async function loadNotificationIds() {
  const storedIds = await AsyncStorage.getItem(notificationIdsKey);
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

async function saveNotificationIds(ids: string[]) {
  await AsyncStorage.setItem(notificationIdsKey, JSON.stringify(ids));
}

function normalizePermissionStatus(status: string): NotificationPermissionResult["status"] {
  if (status === "granted" || status === "denied" || status === "undetermined") {
    return status;
  }

  return "unavailable";
}

export const notificationService = {
  requestPermissions,
  getPermissionStatus,
  setupNotifications,
  scheduleDailyStepReminder,
  scheduleMealReminder,
  scheduleWorkoutReminder,
  cancelAllNotifications
};
