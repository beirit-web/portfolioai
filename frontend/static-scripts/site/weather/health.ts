/** Air quality, pollen and how strenuous each hour is. */
import type { WeatherPayload } from "./types.ts";
import { getWeatherTexts } from "./texts.ts";
import { optionalNumber, parseApiLocalDateTime } from "./format.ts";

// Words for the bands of the European Air Quality Index.
export const airQualityLabel = (aqi: number) => {
  const texts = getWeatherTexts();
  if (aqi <= 20) return texts.air_good;
  if (aqi <= 40) return texts.air_fair;
  if (aqi <= 60) return texts.air_moderate;
  return aqi <= 80 ? texts.air_poor : texts.air_very_poor;
};

export const fineDustLabel = (pm25: number) => {
  const texts = getWeatherTexts();
  return pm25 > 50 ? texts.fine_dust_high : pm25 > 15 ? texts.fine_dust_elevated : texts.fine_dust_low;
};

export const getHealthHourlyItems = (payload: WeatherPayload) => {
  const weather = payload?.hourly || {};
  const air = payload?.airQualityHourly || {};
  if (!Array.isArray(weather.time) || !weather.time.length) return [];

  const currentDate = parseApiLocalDateTime(
    payload?.current?.time,
    payload?.utcOffsetSeconds,
  );
  const currentTs = currentDate?.getTime() || Date.now();
  const airIndexByTime = new Map<string, number>(
    (air.time || []).map((time: string, index: number): [string, number] => [time, index]),
  );
  const pollenKeys = [
    "alder_pollen",
    "birch_pollen",
    "grass_pollen",
    "mugwort_pollen",
    "ragweed_pollen",
  ];
  const items: { time: string; date: Date; hour: number; rain: number; apparent: number; uv: number; aqi: number; pollen: number; }[] = [];

  weather.time.forEach((time: string, weatherIndex: number) => {
    if (items.length >= 24) return;
    const date = parseApiLocalDateTime(time, payload?.utcOffsetSeconds);
    if (!date || date.getTime() < currentTs - 60 * 60 * 1000) return;
    const airIndex = airIndexByTime.get(time);
    const pollenValues = pollenKeys
      .map((key) => optionalNumber(air[key]?.[airIndex]))
      .filter(Number.isFinite);
    items.push({
      time,
      date,
      hour: Number(time.slice(11, 13)),
      rain: optionalNumber(weather.precipitation_probability?.[weatherIndex]),
      apparent: optionalNumber(
        weather.apparent_temperature?.[weatherIndex] ??
          weather.temperature_2m?.[weatherIndex],
      ),
      uv: optionalNumber(weather.uv_index?.[weatherIndex]),
      aqi: optionalNumber(air.european_aqi?.[airIndex]),
      pollen: pollenValues.length ? Math.max(...pollenValues) : null,
    });
  });

  return items.map((item) => {
    const rainPenalty = Number.isFinite(item.rain) ? Math.min(item.rain / 100, 1) * 30 : 0;
    const airPenalty = Number.isFinite(item.aqi)
      ? Math.min(Math.max(item.aqi - 20, 0) / 80, 1) * 30
      : 0;
    const pollenPenalty = Number.isFinite(item.pollen)
      ? Math.min(item.pollen / 50, 1) * 25
      : 0;
    const temperaturePenalty = Number.isFinite(item.apparent)
      ? Math.min(Math.abs(item.apparent - 20) / 20, 1) * 15
      : 0;
    const uvPenalty = Number.isFinite(item.uv)
      ? Math.min(Math.max(item.uv - 3, 0) / 5, 1) * 15
      : 0;
    const score = rainPenalty + airPenalty + pollenPenalty + temperaturePenalty + uvPenalty;
    const reasons = [
      { key: "health_reason_rain", penalty: rainPenalty },
      { key: "health_reason_air", penalty: airPenalty },
      { key: "health_reason_pollen", penalty: pollenPenalty },
      { key: item.apparent < 20 ? "health_reason_cold" : "health_reason_heat", penalty: temperaturePenalty },
      { key: "health_reason_uv", penalty: uvPenalty },
    ]
      .sort((a, b) => b.penalty - a.penalty)
      // Always name the main reason, a second one only when it matters too.
      .filter((reason, index) => index === 0 || (index === 1 && reason.penalty >= 8))
      .map((reason) => reason.key);
    const complete = [item.rain, item.aqi, item.pollen, item.apparent, item.uv].every(Number.isFinite);
    return {
      ...item,
      score,
      reasons,
      complete,
      level: !complete ? "unavailable" : score >= 55 ? "high" : score >= 25 ? "elevated" : "low",
    };
  });
};
