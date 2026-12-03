import { escapeHtml } from "../html";
import { en, type MessageKey } from "./en";
import { fr } from "./fr";
import { mfe } from "./mfe";

/** "mfe" is the ISO 639-3 code for Kreol Morisien (D-43). */
export type Language = "en" | "fr" | "mfe";
export type MessageValues = Record<string, string | number>;

const STORAGE_KEY = "crop-helper-language";
const LANGUAGES: readonly Language[] = ["en", "fr", "mfe"];
/** Languages the farmer can pick. French is selectable from #189; unreviewed keys still fall back to English (D-36). */
export const SELECTABLE_LANGUAGES: readonly Language[] = ["en", "fr", "mfe"];

let currentLanguage: Language = readSavedLanguage();

function readSavedLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return LANGUAGES.includes(saved as Language) ? (saved as Language) : "en";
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

/** At startup a saved choice that is no longer selectable resets to English. */
export function startupLanguage(): void {
  if (!SELECTABLE_LANGUAGES.includes(currentLanguage)) setLanguage("en");
  document.documentElement.lang = currentLanguage;
}

function interpolate(message: string, values: MessageValues): string {
  return message.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : match,
  );
}

function translated(key: MessageKey): string | null {
  if (currentLanguage === "fr") return fr[key];
  if (currentLanguage === "mfe") return mfe[key];
  return null;
}

export function t(key: MessageKey, values: MessageValues = {}): string {
  return interpolate(translated(key) ?? en[key], values);
}

/**
 * Safety, dose and FAREI-derived wording (D-43). The Kreol text is a first-pass translation that
 * no fluent reviewer has checked yet, so the English original is always shown beneath it.
 * Returns escaped HTML. In English, or when no translation exists, only the English text.
 */
export function tSafe(key: MessageKey, values: MessageValues = {}): string {
  const text = translated(key);
  const original = interpolate(en[key], values);
  if (text === null) return escapeHtml(original);
  const shown = interpolate(text, values);
  if (shown === original) return escapeHtml(shown);
  return `${escapeHtml(shown)}<span class="safety-original" lang="en">${escapeHtml(original)}</span>`;
}

const FRENCH_REVIEWED_KEYS: ReadonlySet<MessageKey> = new Set();

export function isFrenchReviewed(key: MessageKey): boolean {
  return FRENCH_REVIEWED_KEYS.has(key);
}
