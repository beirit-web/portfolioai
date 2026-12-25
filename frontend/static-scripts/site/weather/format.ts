/** Numbers, times and places as readable text. */
import { getCurrentLang, getCurrentLocale, getWeatherTexts } from "./texts.ts";

// Provider nulls and blank values represent missing measurements, not zero.
export const optionalNumber = (value: unknown) => {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return Number.NaN;
  const number = Number(value);
  return Number.isFinite(number) ? number : Number.NaN;
};

export const parseApiLocalDateTime = (iso: string, utcOffsetSeconds = 0) => {
  if (!iso || typeof iso !== "string") return null;
  const utcBase = Date.parse(`${iso}Z`);
  if (Number.isNaN(utcBase)) return null;
  return new Date(utcBase - utcOffsetSeconds * 1000);
};

export const formatClock = (date: Date, timeZone?: string) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "--:--";
  return new Intl.DateTimeFormat(getCurrentLocale(), {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timeZone || undefined,
  }).format(date);
};

export const formatDateTime = (date: Date, timeZone?: string) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(getCurrentLocale(), {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timeZone || undefined,
  }).format(date);
};

export const formatDayName = (isoDate: string, idx: number) => {
  const texts = getWeatherTexts();
  if (idx === 0) return texts.today;
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat(getCurrentLocale(), {
    weekday: "short",
  }).format(parsed);
};

export const formatPercent = (value: number) => {
  const numeric = optionalNumber(value);
  return Number.isFinite(numeric) ? `${Math.round(numeric)}\u00a0%` : "--";
};

export const formatTemperature = (value: number) => {
  const numeric = optionalNumber(value);
  return Number.isFinite(numeric) ? `${Math.round(numeric)}°`.replace("-", "\u2212") : "--";
};

export const formatWindDirection = (value: unknown) => {
  const degrees = optionalNumber(value);
  if (!Number.isFinite(degrees)) return null;

  const lang = getCurrentLang();
  const directions: Record<string, string[][]> = {
    de: [
      ["N", "Norden"],
      ["NO", "Nordosten"],
      ["O", "Osten"],
      ["SO", "Südosten"],
      ["S", "Süden"],
      ["SW", "Südwesten"],
      ["W", "Westen"],
      ["NW", "Nordwesten"],
    ],
    ru: [
      ["С", "севера"],
      ["СВ", "северо-востока"],
      ["В", "востока"],
      ["ЮВ", "юго-востока"],
      ["Ю", "юга"],
      ["ЮЗ", "юго-запада"],
      ["З", "запада"],
      ["СЗ", "северо-запада"],
    ],
    uk: [
      ["Пн", "північний"],
      ["ПнСх", "північно-східний"],
      ["Сх", "східний"],
      ["ПдСх", "південно-східний"],
      ["Пд", "південний"],
      ["ПдЗх", "південно-західний"],
      ["Зх", "західний"],
      ["ПнЗх", "північно-західний"],
    ],
  };
  const normalized = ((degrees % 360) + 360) % 360;
  const options = directions[lang] || directions.de;
  return options[Math.round(normalized / 45) % options.length];
};

export const formatDurationHours = (milliseconds: number) => {
  const numeric = optionalNumber(milliseconds);
  if (!Number.isFinite(numeric) || numeric < 0) return "--";
  const hours = numeric / (60 * 60 * 1000);
  return new Intl.NumberFormat(getCurrentLocale(), {
    maximumFractionDigits: 1,
    minimumFractionDigits: hours < 10 ? 1 : 0,
  }).format(hours);
};

export const buildPlaceLabel = (place: { name?: string; admin1?: string; country?: string }) => {
  const hasRegion = Boolean(String(place?.admin1 || "").trim());
  const parts = [place?.name, place?.admin1, hasRegion ? "" : place?.country]
    .map((part) => String(part || "").trim())
    .filter(Boolean);
  // The Ukrainian place data spells Hamburg with "ґ" and would show it twice.
  const names = parts.map((part) => part === "Гамбурґ" ? "Гамбург" : part);
  return [...new Set(names)].join(", ") || getWeatherTexts().default_city;
};
