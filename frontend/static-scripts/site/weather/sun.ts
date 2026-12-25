/** Clock change, solstice and the turn of sunrise and sunset. */
import type { WeatherPayload } from "./types.ts";
import { getCurrentLocale } from "./texts.ts";
import { optionalNumber, parseApiLocalDateTime } from "./format.ts";

/** Next daylight saving change at the place itself; empty where clocks never change. */
export const getClockChangeTip = (payload: WeatherPayload, texts: Record<string, string>) => {
  if (!payload.timezone) return "";
  const minute = 60 * 1000;
  const day = 24 * 60 * minute;
  const localParts = new Intl.DateTimeFormat("en-US", {
    timeZone: payload.timezone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
  });
  const offsetAt = (ts: number) => {
    const part = Object.fromEntries(localParts.formatToParts(ts).map(({ type, value }) => [type, Number(value)]));
    return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute) - ts;
  };
  const now = parseApiLocalDateTime(payload.current?.time, payload.utcOffsetSeconds)?.getTime() || Date.now();
  let before = Math.floor(now / minute) * minute;
  const oldOffset = offsetAt(before);
  const end = before + 366 * day;
  while (before < end && offsetAt(before + day) === oldOffset) before += day;
  if (before >= end) return "";
  let after = before + day;
  while (after - before > minute) {
    const middle = before + Math.floor((after - before) / 2 / minute) * minute;
    if (offsetAt(middle) === oldOffset) before = middle;
    else after = middle;
  }
  const newOffset = offsetAt(after);
  const clock = (offset: number) => new Date(after + offset).toISOString().slice(11, 16);
  const date = new Intl.DateTimeFormat(getCurrentLocale(), {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: payload.timezone,
  }).format(after);
  const sentence = (newOffset > oldOffset ? texts.clock_forward : texts.clock_back)
    .replace("{from}", clock(oldOffset))
    .replace("{to}", clock(newOffset));
  return `${date}${date.endsWith(".") ? "" : "."} ${sentence}`;
};

/** Solstice moment in UTC: Meeus' mean formula, within about a quarter of an hour. */
const solsticeAt = (year: number, june: boolean) => {
  const y = (year - 2000) / 1000;
  const julianDay = june
    ? 2451716.56767 + 365241.62603 * y + 0.00325 * y ** 2 + 0.00888 * y ** 3 - 0.0003 * y ** 4
    : 2451900.05952 + 365242.74049 * y - 0.06223 * y ** 2 - 0.00823 * y ** 3 + 0.00032 * y ** 4;
  return (julianDay - 2440587.5) * 24 * 60 * 60 * 1000;
};

/** Next solstice, after which the days get longer or shorter again at the place. */
export const getDaylightTip = (payload: WeatherPayload, texts: Record<string, string>) => {
  const latitude = optionalNumber(payload.latitude);
  // Close to the equator the length of the day hardly changes.
  if (!payload.timezone || !Number.isFinite(latitude) || Math.abs(latitude) < 2) return "";
  const now = parseApiLocalDateTime(payload.current?.time, payload.utcOffsetSeconds)?.getTime() || Date.now();
  const year = new Date(now).getUTCFullYear();
  const next = [[year, true], [year, false], [year + 1, true]]
    .map(([solsticeYear, june]) => ({ at: solsticeAt(solsticeYear as number, june as boolean), june: june as boolean }))
    .find(({ at }) => at > now);
  const date = new Intl.DateTimeFormat(getCurrentLocale(), {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: payload.timezone,
  }).format(next.at);
  // In the south the June solstice is the shortest day.
  const longer = next.june === latitude < 0;
  // "2026 г." already ends with a full stop.
  return (longer ? texts.daylight_longer : texts.daylight_shorter)
    .replace("{date}.", date.endsWith(".") ? date : `${date}.`);
};

/**
 * Sunrise and sunset in UTC minutes for a UTC day (NOAA approximation, about a
 * minute). Their clock times turn a few days apart, not at the solstice itself.
 */
const sunEventsOn = (dayStart: number, latitude: number, longitude: number) => {
  const start = new Date(dayStart);
  const year = start.getUTCFullYear();
  const length = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000;
  const g = 2 * Math.PI / length * ((dayStart - Date.UTC(year, 0, 1)) / 86400000 + 0.5);
  const equation = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g)
    - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const declination = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g)
    - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g)
    - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const phi = latitude * Math.PI / 180;
  const hourAngle = Math.acos(Math.cos(90.833 * Math.PI / 180) / (Math.cos(phi) * Math.cos(declination))
    - Math.tan(phi) * Math.tan(declination)) * 180 / Math.PI;
  return {
    sunrise: 720 - 4 * (longitude + hourAngle) - equation,
    sunset: 720 - 4 * (longitude - hourAngle) - equation,
  };
};

/** When sunrise or sunset turned or turns earlier or later again; the turn is flat, so about. */
export const getSunTurnTip = (payload: WeatherPayload, texts: Record<string, string>) => {
  const latitude = optionalNumber(payload.latitude);
  const longitude = optionalNumber(payload.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return "";
  const now = parseApiLocalDateTime(payload.current?.time, payload.utcOffsetSeconds)?.getTime() || Date.now();
  const today = Math.floor((now + (payload.utcOffsetSeconds || 0) * 1000) / 86400000) * 86400000;
  const days = Array.from({ length: 31 + 370 }, (_, index) => today + (index - 31) * 86400000);
  const events = days.map(day => sunEventsOn(day, latitude, longitude));
  // Polar day or night: no sunrise or sunset whose clock time could turn.
  if (events.some(({ sunrise, sunset }) => !Number.isFinite(sunrise) || !Number.isFinite(sunset))) return "";
  const date = (index: number) => new Intl.DateTimeFormat(getCurrentLocale(), {
    day: "numeric", month: "long", timeZone: "UTC",
  }).format(days[index]);
  return (["sunrise", "sunset"] as const).map(event => {
    const step = (index: number) => Math.sign(events[index + 1][event] - events[index][event]);
    const turns = days.slice(1, -1).map((_, offset) => offset + 1).filter(index => step(index) !== step(index - 1));
    // A recent turn is still news; otherwise the next one is announced.
    const index = turns.filter(turn => turn <= 31).pop() ?? turns.find(turn => turn > 31);
    if (index === undefined) return null;
    const later = step(index) > 0;
    const sentence = texts[`${event}_${later ? "later" : "earlier"}`];
    return { index, text: `${index <= 31 ? texts.turn_since : texts.turn_from} ${date(index)} ${sentence}` };
  }).filter(Boolean).sort((first, second) => first.index - second.index).map(({ text }) => text).join(" ");
};
