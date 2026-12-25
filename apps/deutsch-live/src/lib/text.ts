import { ui } from "../i18n";

// Kyrillischer Text wird als Russisch ausgezeichnet, alles andere als Deutsch.
export function contentLanguage(text: string) {
  return /[\u0400-\u04ff]/.test(text) ? "ru" : "de";
}

// Sprachniveau der Inhalte als leichte, mittlere oder schwere Stufe.
export function formatLevel(level?: string) {
  const normalized = level?.toLowerCase();
  if (normalized === "a2") return ui.levels.medium;
  if (normalized === "b1") return ui.levels.hard;
  return ui.levels.easy;
}
