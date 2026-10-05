import type { TFunction } from "i18next";

import i18n from "../i18n";

export function getIntlLocale(language = i18n.language) {
  if (language?.startsWith("zh")) return "zh-CN-u-nu-hanidec";
  if (language?.startsWith("es")) return "es-ES";
  if (language?.startsWith("fr")) return "fr-FR";
  if (language?.startsWith("de")) return "de-DE";
  if (language?.startsWith("it")) return "it-IT";
  if (language?.startsWith("tr")) return "tr-TR";
  if (language?.startsWith("ru")) return "ru-RU";
  if (language?.startsWith("hi")) return "hi-IN";
  if (language?.startsWith("pl")) return "pl-PL";
  if (language?.startsWith("ko")) return "ko-KR";
  return "en-US";
}

export function formatLocalizedNumber(value: number, language?: string, options?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(getIntlLocale(language), options).format(value);
}

export function formatLocalizedCompactNumber(value: number, language?: string) {
  return formatLocalizedNumber(value, language, {
    notation: "compact",
    maximumFractionDigits: 1
  });
}

export function formatLocalizedDate(date: Date, language?: string, options?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(getIntlLocale(language), options).format(date);
}

export function formatLocalizedTime(date: Date, language?: string, options?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(getIntlLocale(language), options).format(date);
}

export function formatDurationMinutes(minutes: number, t: TFunction, language?: string) {
  return t("common.minutesShort", {
    count: formatLocalizedNumber(minutes, language),
    defaultValue: "{{count}} min"
  });
}

export function buildLocalizedWeekdayLabels(language?: string) {
  const base = new Date(2026, 6, 12);

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(base);
    date.setDate(base.getDate() + index);
    return formatLocalizedDate(date, language, { weekday: "narrow" });
  });
}
