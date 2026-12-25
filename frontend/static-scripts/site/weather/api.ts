/** Place search, forecast and air quality from Open-Meteo. */
import type { WeatherPayload } from "./types.ts";
import { getCurrentLang } from "./texts.ts";
import { optionalNumber, buildPlaceLabel } from "./format.ts";
import { normalizeQuery } from "./storage.ts";

const fetchJson = async (url: string, signal: AbortSignal) => {
  const response = await fetch(url, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`API ${response.status}`);
  }
  return response.json();
};

/** The best match for the search text, or undefined. */
export const findPlace = async (query: string, signal: AbortSignal) => {
  const lang = getCurrentLang();
  // In Ukrainian "Гамбург" only finds places in the USA.
  const placeQuery = lang === "uk" && normalizeQuery(query) === "гамбург" ? "Гамбурґ" : query;
  const geoUrl =
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(placeQuery)}` +
    `&count=1&language=${lang}&format=json`;
  const geo = await fetchJson(geoUrl, signal);
  return geo?.results?.[0];
};

/** Forecast and air quality; the weather is still shown when the air quality is missing. */
export const fetchWeather = async (place: any, signal: AbortSignal): Promise<WeatherPayload> => {
  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
    "&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m,pressure_msl,uv_index" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset" +
    "&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,uv_index" +
    "&past_hours=0&forecast_days=5&timezone=auto";
  const airQualityUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${place.latitude}&longitude=${place.longitude}` +
    "&current=european_aqi,pm2_5,alder_pollen,birch_pollen,grass_pollen,mugwort_pollen,ragweed_pollen" +
    "&hourly=european_aqi,pm2_5,alder_pollen,birch_pollen,grass_pollen,mugwort_pollen,ragweed_pollen" +
    "&forecast_hours=24&timezone=auto";
  const [data, airQualityData] = await Promise.all([
    fetchJson(forecastUrl, signal),
    fetchJson(airQualityUrl, signal).catch((): null => null),
  ]);
  return {
    city: buildPlaceLabel(place),
    timezone: data.timezone,
    utcOffsetSeconds: data.utc_offset_seconds || 0,
    latitude: optionalNumber(place.latitude),
    longitude: optionalNumber(place.longitude),
    current: data.current || {},
    daily: data.daily || {},
    hourly: data.hourly || {},
    airQuality: airQualityData?.current || {},
    airQualityHourly: airQualityData?.hourly || {},
  };
};
