import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { getQuoteOfTheDay } from "../data/quotes";
import { supabase } from "../lib/supabase";
import { getTodaySteps } from "./HealthService";
import {chatLocale} from "../utils/chatLocalization";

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

export type NotificationPreferences = {
  stepReminderEnabled: boolean;
  stepReminderTime: string;
  mealReminderEnabled: boolean;
  mealReminderTime: string;
  workoutReminderEnabled: boolean;
  workoutReminderTime: string;
  calendarEventRemindersEnabled: boolean;
  communityNotificationsEnabled: boolean;
  updatedAt?: string;
};

const notificationIdsKey = "peefit:notificationIds";
const notificationPreferencesKey = "peefit:notificationPreferences";
const notificationChannelId = "peefit-reminders";

const defaultNotificationPreferences: NotificationPreferences = {
  stepReminderEnabled: true,
  stepReminderTime: "21:00",
  mealReminderEnabled: true,
  mealReminderTime: "12:00",
  workoutReminderEnabled: true,
  workoutReminderTime: "18:00",
  calendarEventRemindersEnabled: true,
  communityNotificationsEnabled: true
};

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
        : "Notification permission is needed before Peefit can schedule reminders."
    };
  } catch {
    return {
      granted: false,
      status: "unavailable",
      message: "Notification permissions are not available in this runtime."
    };
  }
}

export async function setupNotifications(userId?: string): Promise<NotificationSetupResult> {
  if (Platform.OS === "web") {
    return {
      granted: false,
      status: "unavailable",
      message: "Browser preview can save notification preferences, but local notifications must be tested on a device."
    };
  }

  // Notification APIs are optional in Expo Go and older preview runtimes.
  // Keep registration inside one boundary so a missing native module falls
  // back to an in-app status instead of crashing the navigation tree.
  try {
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
    if (pushToken && userId) {
      await savePushToken(userId, pushToken);
    }

    return {
      ...permission,
      pushToken,
      message: pushToken
        ? "Notifications are ready and a push token was created."
        : "Local notifications are ready. Push token creation will be retried from a device build."
    };
  } catch {
    return {
      granted: false,
      status: "unavailable",
      message: "Notifications are not available in this runtime. Your in-app notification center is still available."
    };
  }
}

export async function scheduleDailyStepReminder(options: {
  userId?: string;
  goal?: number;
  time?: ReminderTime;
} = {}): Promise<ScheduledNotificationResult> {
  const setup = await setupNotifications(options.userId);
  if (!setup.granted) {
    return { scheduled: false, message: setup.message };
  }

  try {
    const { hour, minute } = parseReminderTime(options.time ?? "21:00");
    const stepRecord = await getTodaySteps(options.userId);
    const body = buildDailyStepRecap(stepRecord.stepCount, options.goal ?? 10000);
    const identifier = await Notifications.scheduleNotificationAsync({
      content: {
        title: "Peefit step recap",
        body,
        data: {
          peefitReminder: "dailyStepRecap"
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
      message: "Peefit could not schedule the daily step reminder in this runtime."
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
    title: "Peefit Quote of the Day",
    body: `"${quote.text}" - ${quote.author}`,
    reminderKey: `quoteOfTheDay:${quote.id}`
  });
}

export async function scheduleJourneyCheckIn(time: ReminderTime = "15:30"): Promise<ScheduledNotificationResult> {
  return scheduleSimpleReminder({
    time,
    title: "Peefit journey check-in",
    body: "Small progress still counts. Open Peefit to review your food, steps, and next best action for today.",
    reminderKey: "journeyCheckIn"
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
    message: "All Peefit scheduled notifications have been canceled."
  };
}

async function scheduleSimpleReminder({
  time,
  title,
  body,
  reminderKey,
  userId
}: {
  time: ReminderTime;
  title: string;
  body: string;
  reminderKey: string;
  userId?: string;
}): Promise<ScheduledNotificationResult> {
  const setup = await setupNotifications(userId);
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
          peefitReminder: reminderKey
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
      message: `Peefit could not schedule ${title.toLowerCase()} in this runtime.`
    };
  }
}

export async function getNotificationPreferences(userId?: string): Promise<NotificationPreferences> {
  const localPreferences = await loadLocalNotificationPreferences();
  if (!supabase || !userId) {
    return localPreferences;
  }

  try {
    const { data, error } = await supabase
      .from("notification_preferences")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (error || !data) {
      return localPreferences;
    }

    return {
      stepReminderEnabled: data.step_reminder_enabled ?? localPreferences.stepReminderEnabled,
      stepReminderTime: data.step_reminder_time ?? localPreferences.stepReminderTime,
      mealReminderEnabled: data.meal_reminder_enabled ?? localPreferences.mealReminderEnabled,
      mealReminderTime: data.meal_reminder_time ?? localPreferences.mealReminderTime,
      workoutReminderEnabled: data.workout_reminder_enabled ?? localPreferences.workoutReminderEnabled,
      workoutReminderTime: data.workout_reminder_time ?? localPreferences.workoutReminderTime,
      calendarEventRemindersEnabled: data.calendar_event_reminders_enabled ?? localPreferences.calendarEventRemindersEnabled,
      communityNotificationsEnabled: data.community_notifications_enabled ?? localPreferences.communityNotificationsEnabled,
      updatedAt: data.updated_at
    };
  } catch {
    return localPreferences;
  }
}

export async function saveNotificationPreferences(userId: string | undefined, preferences: Partial<NotificationPreferences>) {
  const current = await getNotificationPreferences(userId);
  const next: NotificationPreferences = {
    ...current,
    ...preferences,
    updatedAt: new Date().toISOString()
  };

  if (supabase && userId) {
    const { error } = await supabase.from("notification_preferences").upsert({
      user_id: userId,
      step_reminder_enabled: next.stepReminderEnabled,
      step_reminder_time: next.stepReminderTime,
      meal_reminder_enabled: next.mealReminderEnabled,
      meal_reminder_time: next.mealReminderTime,
      workout_reminder_enabled: next.workoutReminderEnabled,
      workout_reminder_time: next.workoutReminderTime,
      calendar_event_reminders_enabled: next.calendarEventRemindersEnabled,
      community_notifications_enabled: next.communityNotificationsEnabled,
      updated_at: next.updatedAt
    }, { onConflict: "user_id" });
    if (error) throw error;
  }
  await AsyncStorage.setItem(notificationPreferencesKey, JSON.stringify(next));

  return next;
}

export async function applyReminderPreferences(userId?: string, stepGoal = 10000) {
  const preferences = await getNotificationPreferences(userId);
  const scheduled: ScheduledNotificationResult[] = [];

  if (!preferences.stepReminderEnabled && !preferences.mealReminderEnabled && !preferences.workoutReminderEnabled && !preferences.communityNotificationsEnabled) {
    const canceled = await cancelAllNotifications();
    return {
      scheduled,
      message: canceled.message
    };
  }

  await cancelRememberedNotifications();

  if (preferences.stepReminderEnabled) {
    scheduled.push(await scheduleDailyStepReminder({ userId, goal: stepGoal, time: preferences.stepReminderTime }));
  }

  if (preferences.mealReminderEnabled) {
    scheduled.push(await scheduleSimpleReminder({
      userId,
      time: preferences.mealReminderTime,
      title: "Meal reminder",
      body: "Don't forget to log your meal! What are you eating today?",
      reminderKey: "mealReminder"
    }));
  }

  if (preferences.workoutReminderEnabled) {
    scheduled.push(await scheduleSimpleReminder({
      userId,
      time: preferences.workoutReminderTime,
      title: "Workout reminder",
      body: "Ready for your workout? Let's get moving!",
      reminderKey: "workoutReminder"
    }));
  }

  if (preferences.communityNotificationsEnabled) {
    scheduled.push(await scheduleQuoteOfTheDay("09:00"));
    scheduled.push(await scheduleJourneyCheckIn("15:30"));
  }

  return {
    scheduled,
    message: scheduled.some((item) => item.scheduled)
      ? "Peefit reminders have been scheduled."
      : scheduled[0]?.message ?? "No reminders were scheduled."
  };
}

async function ensureAndroidNotificationChannel() {
  if (Platform.OS !== "android") {
    return;
  }

  await Notifications.setNotificationChannelAsync(notificationChannelId, {
    name: "Peefit reminders",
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

async function cancelRememberedNotifications() {
  if (Platform.OS === "web") {
    await saveNotificationIds([]);
    return;
  }

  const ids = await loadNotificationIds();
  await Promise.allSettled(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
  await saveNotificationIds([]);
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

async function loadLocalNotificationPreferences(): Promise<NotificationPreferences> {
  try {
    const storedPreferences = await AsyncStorage.getItem(notificationPreferencesKey);
    if (!storedPreferences) {
      return defaultNotificationPreferences;
    }

    const parsedPreferences = JSON.parse(storedPreferences) as Partial<NotificationPreferences>;
    return {
      ...defaultNotificationPreferences,
      ...parsedPreferences
    };
  } catch {
    return defaultNotificationPreferences;
  }
}

const pushRegistrationKey = (userId: string) => 'peefit:push-device:v1:' + userId;
let pushRegistrationWrites:Promise<unknown>=Promise.resolve();
const pausedPushRegistrations=new Set<string>();
export function resumePushRegistration(userId:string){pausedPushRegistrations.delete(userId);}
async function savePushToken(userId: string, token: string) {
  const write=pushRegistrationWrites.catch(()=>undefined).then(async()=>{
  if (!supabase) return;
  if(pausedPushRegistrations.has(userId))throw Error('Registration cancelled');
  await AsyncStorage.setItem(pushRegistrationKey(userId), token);
  const result = await supabase.rpc('register_notification_token', { expected_user: userId, device_token: token, device_platform: Platform.OS, device_label: Constants.deviceName ?? Platform.OS, device_language:chatLocale().split('-')[0] });
  if (result.error) throw Error('Push registration unavailable');
  });
  pushRegistrationWrites=write;await write;
}
export async function unregisterPushDevice(userId: string) {
  pausedPushRegistrations.add(userId);
  await pushRegistrationWrites.catch(()=>undefined);
  if (!supabase) return;
  const token = await AsyncStorage.getItem(pushRegistrationKey(userId));
  if (!token) return;
  const auth=await supabase.auth.getUser();
  if(auth.error||auth.data.user?.id!==userId)throw Error('Session changed');
  const { error } = await supabase.from('notification_push_tokens').delete().eq('user_id', userId).eq('token', token);
  if (error) throw Error('Push device removal unavailable');
  await AsyncStorage.removeItem(pushRegistrationKey(userId));
}
export async function syncPushDeviceLanguage(userId:string){const token=await AsyncStorage.getItem(pushRegistrationKey(userId));if(token)await savePushToken(userId,token);}

function normalizePermissionStatus(status: string): NotificationPermissionResult["status"] {
  if (status === "granted" || status === "denied" || status === "undetermined") {
    return status;
  }

  return "unavailable";
}

export type RemoteNotification = {
  metadata?:Record<string,unknown>;
  id: string;
  type: string;
  title: string;
  message: string;
  actorId?: string;
  entityId?: string;
  readAt?: string;
  createdAt: string;
};

export async function getRemoteNotifications(userId?: string, limit = 50): Promise<RemoteNotification[]> {
  if (!supabase || !userId) return [];
  const { data, error } = await supabase.from("notifications").select("id,type,title,message,actor_id,entity_id,metadata,read_at,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(limit);
  if (error || !data) throw error ?? new Error("Notifications could not be loaded.");
  return data.filter((row) => typeof row.id === "string").map((row) => ({ metadata:row.metadata as Record<string,unknown>|undefined,id: row.id as string, type: typeof row.type === "string" ? row.type : "", title: typeof row.title === "string" ? row.title : "", message: typeof row.message === "string" ? row.message : "", actorId: typeof row.actor_id === "string" ? row.actor_id : undefined, entityId: typeof row.entity_id === "string" ? row.entity_id : undefined, readAt: typeof row.read_at === "string" ? row.read_at : undefined, createdAt: typeof row.created_at === "string" ? row.created_at : "" }));
}

export async function markRemoteNotificationRead(userId: string | undefined, notificationId: string) {
  if (!supabase || !userId) return;
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", notificationId).eq("user_id", userId);
  if (error) throw error;
}

export async function clearRemoteNotifications(userId?: string) {
  if (!supabase || !userId) return;
  const { error } = await supabase.from("notifications").delete().eq("user_id", userId);
  if (error) throw error;
}

export async function deliverPendingPushNotifications() {
  if (!supabase) return;
  try {
    const { error } = await supabase.functions.invoke("send-push-notifications", { body: {} });
    if (error) throw error;
  } catch {
    // Server cron retries independently; app opening also requests a scoped pass.
  }
}

export const notificationService = {
  requestPermissions,
  getPermissionStatus,
  setupNotifications,
  getNotificationPreferences,
  saveNotificationPreferences,
  applyReminderPreferences,
  scheduleDailyStepReminder,
  scheduleMealReminder,
  scheduleWorkoutReminder,
  scheduleQuoteOfTheDay,
  scheduleJourneyCheckIn,
  cancelAllNotifications
};
