/** The current readings. */
import type { WeatherPayload } from "./types.ts";
import { getWeatherTexts, getWeatherMeta } from "./texts.ts";
import { optionalNumber, parseApiLocalDateTime, formatDateTime, formatPercent, formatTemperature, formatWindDirection } from "./format.ts";
import type { WeatherElements } from "./elements.ts";
import { getHourlySnapshot } from "./hourly.ts";

export const renderCurrent = (elements: WeatherElements, payload: WeatherPayload) => {
  const {
    cityNameEl,
    timeTextEl,
    tempNowEl,
    miniNowEl,
    rainNowEl,
    windValueEl,
    windHintEl,
    humValueEl,
    humHintEl,
    uvValueEl,
    uvHintEl,
    precipValueEl,
    precipHintEl,
    pressureValueEl,
    pressureHintEl,
  } = elements;
  const texts = getWeatherTexts();
  const { current, daily, hourly, city, timezone, utcOffsetSeconds } = payload;
  const currentSnapshot = getHourlySnapshot(current?.time, hourly, utcOffsetSeconds);
  const weather = getWeatherMeta(currentSnapshot.weatherCode ?? current?.weather_code);
  const currentDate = parseApiLocalDateTime(current?.time, utcOffsetSeconds);
  const precipChance =
    currentSnapshot.probability ??
    daily?.precipitation_probability_max?.[0] ??
    null;
  const uv = current?.uv_index ?? daily?.uv_index_max?.[0];
  const humidity = optionalNumber(current?.relative_humidity_2m);
  const wind = optionalNumber(current?.wind_speed_10m);
  const windDirection = formatWindDirection(current?.wind_direction_10m);
  const pressure = optionalNumber(current?.pressure_msl);

  cityNameEl.textContent = city;
  timeTextEl.textContent = `${formatDateTime(currentDate, timezone)} • ${weather.label}`;
  tempNowEl.textContent = formatTemperature(current?.temperature_2m);
  miniNowEl.textContent =
    `${texts.max_short}: ${formatTemperature(daily?.temperature_2m_max?.[0])} • ` +
    `${texts.min_short}: ${formatTemperature(daily?.temperature_2m_min?.[0])}`;
  rainNowEl.textContent = `${texts.rain_probability} ${formatPercent(precipChance)}`;

  const windStrength =
    wind > 28 ? texts.wind_stormy : wind > 14 ? texts.wind_breezy : texts.wind_calm;
  windValueEl.textContent = Number.isFinite(wind)
    ? `${Math.round(wind)}\u00a0${texts.unit_speed}${windDirection ? ` · ${windDirection[0]}` : ""}`
    : "--";
  windHintEl.textContent = !Number.isFinite(wind) ? texts.health_unavailable : windDirection
    ? `${windStrength} · ${texts.wind_from} ${windDirection[1]}`
    : windStrength;

  humValueEl.textContent = Number.isFinite(humidity) ? `${Math.round(humidity)}\u00a0%` : "--";
  humHintEl.textContent =
    !Number.isFinite(humidity) ? texts.health_unavailable : humidity > 70
      ? texts.humidity_humid
      : humidity < 40
        ? texts.humidity_dry
        : texts.humidity_ok;

  uvValueEl.textContent = Number.isFinite(optionalNumber(uv)) ? String(Math.round(optionalNumber(uv))) : texts.uv_unknown;
  uvHintEl.textContent =
    optionalNumber(uv) >= 6
      ? texts.uv_high
      : optionalNumber(uv) >= 3
        ? texts.uv_medium
        : Number.isFinite(optionalNumber(uv))
          ? texts.uv_low
          : texts.uv_unknown;

  precipValueEl.textContent = formatPercent(precipChance);
  precipHintEl.textContent =
    !Number.isFinite(optionalNumber(precipChance)) ? texts.health_unavailable : optionalNumber(precipChance) > 50 ? texts.precip_likely : texts.precip_low;

  pressureValueEl.textContent = Number.isFinite(pressure) ? `${Math.round(pressure)}\u00a0${texts.unit_pressure}` : "--";
  pressureHintEl.textContent = Number.isFinite(pressure)
    ? pressure < 1000
      ? texts.pressure_low
      : pressure > 1025
        ? texts.pressure_high
        : texts.pressure_normal
    : "--";
};
