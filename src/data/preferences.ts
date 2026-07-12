import AsyncStorage from "@react-native-async-storage/async-storage";

export type AppLanguage = "English" | "Spanish" | "French";
export type UnitSystem = "Metric" | "Imperial";

export type AppPreferences = {
  language: AppLanguage;
  units: UnitSystem;
  dailySummary: boolean;
  workoutReminders: boolean;
  mealReminders: boolean;
  healthKitEnabled: boolean;
  googleFitEnabled: boolean;
};

const preferencesKey = "fitai:preferences";

export const defaultPreferences: AppPreferences = {
  language: "English",
  units: "Metric",
  dailySummary: true,
  workoutReminders: true,
  mealReminders: false,
  healthKitEnabled: false,
  googleFitEnabled: false
};

export const languageOptions: AppLanguage[] = ["English", "Spanish", "French"];
export const unitOptions: UnitSystem[] = ["Metric", "Imperial"];

export async function loadPreferences() {
  const storedPreferences = await AsyncStorage.getItem(preferencesKey);
  if (!storedPreferences) {
    return defaultPreferences;
  }

  try {
    return {
      ...defaultPreferences,
      ...(JSON.parse(storedPreferences) as Partial<AppPreferences>)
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
