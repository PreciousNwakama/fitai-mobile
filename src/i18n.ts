import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { getLocales } from "react-native-localize";
import AsyncStorage from "@react-native-async-storage/async-storage";

import de from "./data/translations/de.json";
import en from "./data/translations/en.json";
import es from "./data/translations/es.json";
import fr from "./data/translations/fr.json";
import hi from "./data/translations/hi.json";
import it from "./data/translations/it.json";
import ko from "./data/translations/ko.json";
import pl from "./data/translations/pl.json";
import ru from "./data/translations/ru.json";
import tr from "./data/translations/tr.json";
import zh from "./data/translations/zh.json";

const resources = {
  de: { translation: de },
  en: { translation: en },
  es: { translation: es },
  fr: { translation: fr },
  hi: { translation: hi },
  it: { translation: it },
  ko: { translation: ko },
  pl: { translation: pl },
  ru: { translation: ru },
  tr: { translation: tr },
  zh: { translation: zh }
};

export type SupportedLanguageCode = keyof typeof resources;
export type SupportedLanguageLabel = "English" | "Chinese" | "Spanish" | "French" | "German" | "Italian" | "Turkish" | "Russian" | "Hindi" | "Polish" | "Korean";

const preferencesKey = "fitai:preferences";
const supportedLanguages = Object.keys(resources) as SupportedLanguageCode[];
const languageLabelToCode: Record<SupportedLanguageLabel, SupportedLanguageCode> = {
  English: "en",
  Chinese: "zh",
  Spanish: "es",
  French: "fr",
  German: "de",
  Italian: "it",
  Turkish: "tr",
  Russian: "ru",
  Hindi: "hi",
  Polish: "pl",
  Korean: "ko"
};
const languageCodeToLabel = Object.fromEntries(
  Object.entries(languageLabelToCode).map(([label, code]) => [code, label])
) as Record<SupportedLanguageCode, SupportedLanguageLabel>;

const deviceLanguage = getLocales()[0]?.languageCode ?? "en";
const initialLanguage = isSupportedLanguageCode(deviceLanguage) ? deviceLanguage : "en";

void i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage,
  fallbackLng: "en",
  compatibilityJSON: "v4",
  interpolation: {
    escapeValue: false
  }
});

void hydrateSavedLanguage();

export const languageOptions: Array<{ label: SupportedLanguageLabel; code: SupportedLanguageCode; nativeName: string }> = [
  { label: "English", code: "en", nativeName: "English" },
  { label: "Chinese", code: "zh", nativeName: "中文" },
  { label: "Spanish", code: "es", nativeName: "Español" },
  { label: "French", code: "fr", nativeName: "Français" },
  { label: "German", code: "de", nativeName: "Deutsch" },
  { label: "Italian", code: "it", nativeName: "Italiano" },
  { label: "Turkish", code: "tr", nativeName: "Türkçe" },
  { label: "Russian", code: "ru", nativeName: "Русский" },
  { label: "Hindi", code: "hi", nativeName: "हिन्दी" },
  { label: "Polish", code: "pl", nativeName: "Polski" },
  { label: "Korean", code: "ko", nativeName: "한국어" }
];

export function getLanguageCodeFromPreference(language: string | undefined): SupportedLanguageCode {
  if (language && isSupportedLanguageCode(language)) {
    return language;
  }

  if (language && language in languageLabelToCode) {
    return languageLabelToCode[language as SupportedLanguageLabel];
  }

  return "en";
}

export function getLanguagePreferenceFromCode(code: string | undefined): SupportedLanguageLabel {
  return isSupportedLanguageCode(code) ? languageCodeToLabel[code] : "English";
}

export async function changeAppLanguage(language: SupportedLanguageLabel | SupportedLanguageCode) {
  const languageCode = getLanguageCodeFromPreference(language);
  await i18n.changeLanguage(languageCode);
  return getLanguagePreferenceFromCode(languageCode);
}

async function hydrateSavedLanguage() {
  try {
    const storedPreferences = await AsyncStorage.getItem(preferencesKey);
    if (!storedPreferences) {
      return;
    }

    const parsedPreferences = JSON.parse(storedPreferences) as { language?: string };
    if (parsedPreferences.language) {
      await i18n.changeLanguage(getLanguageCodeFromPreference(parsedPreferences.language));
    }
  } catch {
    // Keep the device-language fallback when saved preferences are unavailable.
  }
}

function isSupportedLanguageCode(code: string | undefined): code is SupportedLanguageCode {
  return Boolean(code && supportedLanguages.includes(code as SupportedLanguageCode));
}

export default i18n;
