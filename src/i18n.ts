import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { getLocales } from "react-native-localize";

import de from "./data/translations/de.json";
import en from "./data/translations/en.json";
import es from "./data/translations/es.json";
import fr from "./data/translations/fr.json";
import it from "./data/translations/it.json";
import zh from "./data/translations/zh.json";

const resources = {
  de: { translation: de },
  en: { translation: en },
  es: { translation: es },
  fr: { translation: fr },
  it: { translation: it },
  zh: { translation: zh }
};

const supportedLanguages = Object.keys(resources);
const deviceLanguage = getLocales()[0]?.languageCode ?? "en";
const initialLanguage = supportedLanguages.includes(deviceLanguage) ? deviceLanguage : "en";

void i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage,
  fallbackLng: "en",
  compatibilityJSON: "v4",
  interpolation: {
    escapeValue: false
  }
});

export default i18n;
