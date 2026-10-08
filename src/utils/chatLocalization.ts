import type { TOptions } from "i18next";

import i18n from "../i18n";
import en from "../data/translations/en.json";

export type ChatCopyKey = keyof typeof en.chatUi | "unread" | "selected" | "matching";

// Service callbacks and stored notifications use the current app language too.
// Components subscribe through useTranslation so changing language rerenders UI.
export function chatT(key: ChatCopyKey, options?: TOptions): string {
  return i18n.t(`chatUi.${key}`, options);
}

export function chatLocale() {
  return i18n.resolvedLanguage ?? i18n.language ?? "en";
}

export function chatNumber(value: number, options?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(chatLocale(), options).format(value);
}

export function chatTime(value: string | Date) {
  return new Date(value).toLocaleTimeString(chatLocale(), { hour: "numeric", minute: "2-digit" });
}

export function chatDate(value: string | Date, options: Intl.DateTimeFormatOptions) {
  return new Date(value).toLocaleDateString(chatLocale(), options);
}

export function chatMessageText(message?: { text: string; textKey?: string; recalled?: boolean }) {
  if (!message) return "";
  if (message.recalled) return chatT("recalled");
  return message.textKey ? i18n.t(message.textKey) : message.text;
}

export function chatLocationLabel(location: { label?: string; precision?: string }) {
  if (location.precision === "dropped") return chatT("droppedPin");
  if (location.precision === "precise" || location.precision === "approximate") return chatT("currentLocation");
  return location.label || chatT("sharedLocation");
}

export function chatCompareNames(a: string, b: string) {
  try { return new Intl.Collator(chatLocale(), { sensitivity: "base" }).compare(a, b); }
  catch { try { return a.localeCompare(b); } catch { return a < b ? -1 : a > b ? 1 : 0; } }
}

export function chatDirectoryInitial(name: string) {
  const first = Array.from(name.trim())[0]?.toLocaleUpperCase(chatLocale()) ?? "#";
  const code = first.codePointAt(0) ?? 0;
  if (code >= 0xAC00 && code <= 0xD7A3) {
    return Array.from("ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ")[Math.floor((code - 0xAC00) / 588)];
  }
  return /^\p{L}/u.test(first) ? first : "#";
}

export function chatDirectoryLetters(available: string[]) {
  const alphabets: Record<string, string> = {
    de: "AÄBCDEFGHIJKLMNOÖPQRSTUÜVWXYZ",
    es: "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ",
    pl: "AĄBCĆDEĘFGHIJKLŁMNŃOÓPQRSŚTUVWXYZŹŻ",
    tr: "ABCÇDEFGĞHIİJKLMNOÖPQRSŞTUÜVWXYZ",
    ru: "АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ",
    hi: "अआइईउऊऋएऐओऔकखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह",
    ko: "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"
  };
  const language = chatLocale().split("-")[0];
  const alphabet = language === "zh" ? "" : alphabets[language] ?? "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  return [...new Set([...Array.from(alphabet), ...available].filter(letter => letter !== "#"))].sort(chatCompareNames).concat("#");
}
