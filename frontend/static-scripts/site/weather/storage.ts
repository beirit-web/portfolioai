/** The last place and its weather in the browser; storage can be unavailable. */
import type { WeatherPayload } from "./types.ts";
import { getCurrentLang } from "./texts.ts";

export const LAST_QUERY_KEY = "weather_last_query_v1";
export const LAST_CITY_KEY = "weather_last_city";
const CACHE_KEY = "weather_cache_v7";

// Earlier versions kept a list of searched places in these entries.
export const FORMER_HISTORY_KEYS = ["weather_recent_searches_v1", "weather_cache_v6"];
const CACHE_TTL = 10 * 60 * 1000;

export const readStorage = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch (err) {
    return null;
  }
};

export const writeStorage = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch (err) {
    /* localStorage can be unavailable */
  }
};

export const removeStorage = (key: string) => {
  try {
    localStorage.removeItem(key);
  } catch (err) {
    /* ignore */
  }
};

export const normalizeQuery = (value: string) =>
  String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

// Only the place shown last is kept, never a list of earlier searches.
export const readCache = (query: string): WeatherPayload | null => {
  try {
    const cached: WeatherPayload | null = JSON.parse(readStorage(CACHE_KEY) || "null");
    if (!cached?.ts || Date.now() - cached.ts > CACHE_TTL) return null;
    // The place name was fetched in the language of that visit.
    if (cached.lang !== getCurrentLang()) return null;
    return normalizeQuery(cached.query) === normalizeQuery(query) ? cached : null;
  } catch (err) {
    removeStorage(CACHE_KEY);
    return null;
  }
};

export const writeCache = (query: string, payload: WeatherPayload) => {
  writeStorage(CACHE_KEY, JSON.stringify({ ...payload, query, lang: getCurrentLang() }));
};
