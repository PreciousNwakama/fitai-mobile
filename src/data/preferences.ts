import AsyncStorage from "@react-native-async-storage/async-storage";

export type AppLanguage = "English" | "Chinese" | "Spanish" | "French" | "German" | "Italian" | "Turkish" | "Russian" | "Hindi" | "Polish" | "Korean";
export type UnitSystem = "Metric" | "Imperial";

export type AppPreferences = {
  language: AppLanguage;
  units: UnitSystem;
  dailyStepReminders: boolean;
  workoutReminders: boolean;
  mealReminders: boolean;
  mealReminderTime: string;
  workoutReminderTime: string;
  healthKitEnabled: boolean;
  healthConnectEnabled: boolean;
};

const preferencesKey = "fitai:preferences";

export const defaultPreferences: AppPreferences = {
  language: "English",
  units: "Metric",
  dailyStepReminders: true,
  workoutReminders: true,
  mealReminders: false,
  mealReminderTime: "12:30",
  workoutReminderTime: "07:30",
  healthKitEnabled: false,
  healthConnectEnabled: false
};

export const languageOptions: AppLanguage[] = ["English", "Chinese", "Spanish", "French", "German", "Italian", "Turkish", "Russian", "Hindi", "Polish", "Korean"];
export const unitOptions: UnitSystem[] = ["Metric", "Imperial"];

export async function loadPreferences() {
  const storedPreferences = await AsyncStorage.getItem(preferencesKey);
  if (!storedPreferences) {
    return defaultPreferences;
  }

  try {
    const parsedPreferences = JSON.parse(storedPreferences) as Partial<AppPreferences> & {
      dailySummary?: boolean;
      googleFitEnabled?: boolean;
    };
    const legacyHealthConnectPreference = parsedPreferences.googleFitEnabled;
    const legacyDailySummaryPreference = parsedPreferences.dailyStepReminders ?? parsedPreferences.dailySummary;
    return {
      ...defaultPreferences,
      ...parsedPreferences,
      dailyStepReminders: legacyDailySummaryPreference ?? defaultPreferences.dailyStepReminders,
      healthConnectEnabled: parsedPreferences.healthConnectEnabled ?? legacyHealthConnectPreference ?? defaultPreferences.healthConnectEnabled
    };
  } catch {
    return defaultPreferences;
  }
}

export async function savePreferences(preferences: AppPreferences) {
  await AsyncStorage.setItem(preferencesKey, JSON.stringify(preferences));
}

export async function resetPreferences() {
  await AsyncStorage.removeItem(preferencesKey);
  return defaultPreferences;
}
