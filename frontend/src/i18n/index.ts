import { en, type MessageKey } from "./en";
import { fr } from "./fr";

export type Language = "en" | "fr";
export type MessageValues = Record<string, string | number>;

const STORAGE_KEY = "crop-helper-language";
let currentLanguage: Language = readSavedLanguage();

function readSavedLanguage(): Language {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "fr" ? "fr" : "en";
  } catch {
    return "en";
  }
}

export function language(): Language {
  return currentLanguage;
}

export function setLanguage(next: Language): void {
  if (next === currentLanguage) return;
  currentLanguage = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Language still changes for this page when storage is unavailable.
  }
  document.documentElement.lang = next;
  window.dispatchEvent(new Event("language-change"));
}

export function t(key: MessageKey, values: MessageValues = {}): string {
  const translated = currentLanguage === "fr" ? fr[key] : null;
  const message = translated ?? en[key];
  return message.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : match,
  );
}

const FRENCH_REVIEWED_KEYS: ReadonlySet<MessageKey> = new Set();

export function isFrenchReviewed(key: MessageKey): boolean {
  return FRENCH_REVIEWED_KEYS.has(key);
}
