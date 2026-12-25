/** The next hours and the rain in them. */
import type { Series, WeatherPayload } from "./types.ts";
import { optionalNumber, parseApiLocalDateTime, formatClock } from "./format.ts";

export const getHourlySnapshot = (currentTimeIso: string, hourly: Series, utcOffsetSeconds: number) => {
  const currentDate = parseApiLocalDateTime(currentTimeIso, utcOffsetSeconds);
  if (!currentDate || !hourly?.time?.length) return {};

  let bestIndex = -1;
  let bestDelta = Infinity;

  hourly.time.forEach((hourIso: string, idx: number) => {
    const hourDate = parseApiLocalDateTime(hourIso, utcOffsetSeconds);
    if (!hourDate) return;
    const delta = Math.abs(hourDate.getTime() - currentDate.getTime());
    if (delta < bestDelta) {
      bestDelta = delta;
      bestIndex = idx;
    }
  });

  if (bestIndex < 0) return {};

  return {
    probability: hourly.precipitation_probability?.[bestIndex],
    precipitation: hourly.precipitation?.[bestIndex],
    weatherCode: hourly.weather_code?.[bestIndex],
  };
};

export const getUpcomingHourlyItems = (payload: WeatherPayload, limit = 24) => {
  const { current, hourly, timezone, utcOffsetSeconds } = payload;
  if (!hourly?.time?.length) return [];
  const currentDate = parseApiLocalDateTime(current?.time, utcOffsetSeconds);
  const currentTs = currentDate?.getTime() || Date.now();
  const items: { date: Date; time: string; probability: number; precipitation: number; temp: number; apparent: number; uv: number; weatherCode: any; wind: number; }[] = [];

  hourly.time.forEach((isoTime: string, idx: number) => {
    if (items.length >= limit) return;
    const hourDate = parseApiLocalDateTime(isoTime, utcOffsetSeconds);
    if (!hourDate) return;
    if (hourDate.getTime() < currentTs - 60 * 60 * 1000) return;
    items.push({
      date: hourDate,
      time: formatClock(hourDate, timezone),
      probability: optionalNumber(hourly.precipitation_probability?.[idx]),
      precipitation: optionalNumber(hourly.precipitation?.[idx]),
      temp: optionalNumber(hourly.temperature_2m?.[idx]),
      apparent: optionalNumber(hourly.apparent_temperature?.[idx] ?? hourly.temperature_2m?.[idx]),
      uv: optionalNumber(hourly.uv_index?.[idx]),
      weatherCode: hourly.weather_code?.[idx],
      wind: optionalNumber(hourly.wind_speed_10m?.[idx]),
    });
  });

  return items;
};

export type HourlyItem = ReturnType<typeof getUpcomingHourlyItems>[number];

export const getRainWindow = (payload: WeatherPayload) => {
  const items = getUpcomingHourlyItems(payload, 24);
  const rainyIndex = items.findIndex(
    (item) =>
      Number.isFinite(item.probability) && item.probability >= 45 ||
      Number.isFinite(item.precipitation) && item.precipitation >= 0.2,
  );
  const peak = items.reduce(
    (best, item) => {
      const probability = item.probability;
      return Number.isFinite(probability) && probability > best.probability
        ? { ...item, probability } : best;
    },
    { probability: -1, time: "" },
  );

  if (rainyIndex < 0) {
    return { hasRain: false, available: items.some((item) => Number.isFinite(item.probability) || Number.isFinite(item.precipitation)), peak };
  }

  let endIndex = rainyIndex;
  for (let idx = rainyIndex + 1; idx < items.length; idx += 1) {
    const item = items[idx];
    const isRainy =
      Number.isFinite(item.probability) && item.probability >= 45 ||
      Number.isFinite(item.precipitation) && item.precipitation >= 0.2;
    if (!isRainy) break;
    endIndex = idx;
  }

  return {
    hasRain: true,
    available: true,
    start: items[rainyIndex],
    end: items[endIndex],
    peak,
  };
};
