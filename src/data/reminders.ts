import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import type { AppPreferences } from "./preferences";

type ReminderKind = "dailySummary" | "workoutReminders" | "mealReminders";

type ReminderPlan = {
  key: ReminderKind;
  title: string;
  body: string;
  hour: number;
  minute: number;
};

export type LocalReminderStatus = {
  supported: boolean;
  permissionStatus: "granted" | "denied" | "undetermined" | "unavailable";
  scheduledCount: number;
  message: string;
};

const reminderIdsKey = "fitai:localReminderIds";

const reminderPlans: ReminderPlan[] = [
  {
    key: "dailySummary",
    title: "FitAI daily check-in",
    body: "Review your fuel, movement, and progress for today.",
    hour: 20,
    minute: 30
  },
  {
    key: "workoutReminders",
    title: "Time to move",
    body: "A short workout still counts. Log your movement when you are done.",
    hour: 7,
    minute: 30
  },
  {
    key: "mealReminders",
    title: "Log your meal",
    body: "Capture your meal while it is fresh in your mind.",
    hour: 12,
    minute: 30
  }
];

export function configureLocalNotificationPresentation() {
  if (Platform.OS === "web") {
    return;
  }

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false
    })
  });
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
    const permissions = await Notifications.getPermissionsAsync();
    const scheduledIds = await loadReminderIds();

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
  options: { requestPermission?: boolean } = {}
): Promise<LocalReminderStatus> {
  if (Platform.OS === "web") {
    return getLocalReminderStatus();
  }

  try {
    await cancelLocalReminders();

    const activePlans = reminderPlans.filter((plan) => preferences[plan.key]);
    if (!activePlans.length) {
      return {
        supported: true,
        permissionStatus: "undetermined",
        scheduledCount: 0,
        message: "No reminders are selected. Turn on a reminder to schedule it."
      };
    }

    const permissions = options.requestPermission
      ? await Notifications.requestPermissionsAsync()
      : await Notifications.getPermissionsAsync();

    if (permissions.status !== "granted") {
      return {
        supported: true,
        permissionStatus: permissions.status,
        scheduledCount: 0,
        message: permissions.status === "denied"
          ? "Notifications are blocked for FitAI. Enable them in device settings to receive reminders."
          : "Notification permission is needed before FitAI can schedule reminders."
      };
    }

    await ensureAndroidReminderChannel();

    const scheduledIds = await Promise.all(
      activePlans.map((plan) =>
        Notifications.scheduleNotificationAsync({
          content: {
            title: plan.title,
            body: plan.body,
            data: {
              fitaiReminder: plan.key
            }
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            channelId: "fitai-reminders",
            hour: plan.hour,
            minute: plan.minute
          }
        })
      )
    );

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
      message: "FitAI could not schedule reminders in this runtime. Try again from a development build or physical device."
    };
  }
}

export async function cancelLocalReminders(): Promise<LocalReminderStatus> {
  if (Platform.OS === "web") {
    return getLocalReminderStatus();
  }

  const scheduledIds = await loadReminderIds();

  await Promise.all(
    scheduledIds.map((identifier) => Notifications.cancelScheduledNotificationAsync(identifier))
  );
  await saveReminderIds([]);

  const permissions = await Notifications.getPermissionsAsync();

  return {
    supported: true,
    permissionStatus: permissions.status,
    scheduledCount: 0,
    message: "FitAI local reminders have been canceled on this device."
  };
}

async function ensureAndroidReminderChannel() {
  if (Platform.OS !== "android") {
    return;
  }

  await Notifications.setNotificationChannelAsync("fitai-reminders", {
    name: "FitAI reminders",
    importance: Notifications.AndroidImportance.DEFAULT,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#2dd4bf"
  });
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
    return "Notifications are blocked for FitAI. Enable them in device settings to receive reminders.";
  }

  return "Notification permission has not been requested yet.";
}
