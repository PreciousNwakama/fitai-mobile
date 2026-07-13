import AsyncStorage from "@react-native-async-storage/async-storage";

export type AppLanguage = "English" | "Chinese" | "Spanish" | "French";
export type UnitSystem = "Metric" | "Imperial";

export type AppPreferences = {
  language: AppLanguage;
  units: UnitSystem;
  dailySummary: boolean;
  workoutReminders: boolean;
  mealReminders: boolean;
  healthKitEnabled: boolean;
  healthConnectEnabled: boolean;
};

const preferencesKey = "fitai:preferences";

export const defaultPreferences: AppPreferences = {
  language: "English",
  units: "Metric",
  dailySummary: true,
  workoutReminders: true,
  mealReminders: false,
  healthKitEnabled: false,
  healthConnectEnabled: false
};

export const languageOptions: AppLanguage[] = ["English", "Chinese", "Spanish", "French"];
export const unitOptions: UnitSystem[] = ["Metric", "Imperial"];

export async function loadPreferences() {
  const storedPreferences = await AsyncStorage.getItem(preferencesKey);
  if (!storedPreferences) {
    return defaultPreferences;
  }

  try {
    const parsedPreferences = JSON.parse(storedPreferences) as Partial<AppPreferences> & Record<string, boolean | undefined>;
    const legacyHealthConnectPreference = parsedPreferences["google" + "FitEnabled"];
    return {
      ...defaultPreferences,
      ...parsedPreferences,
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
