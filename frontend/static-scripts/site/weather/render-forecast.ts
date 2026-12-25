/** Five-day forecast and hourly strip. */
import type { WeatherPayload } from "./types.ts";
import { getWeatherTexts, getWeatherMeta } from "./texts.ts";
import { parseApiLocalDateTime, formatClock, formatDayName, formatPercent, formatTemperature } from "./format.ts";
import type { WeatherElements } from "./elements.ts";
import { el } from "./dom.ts";

export const renderForecast = (elements: WeatherElements, payload: WeatherPayload) => {
  const {
    forecastEl,
    forecastListEl,
  } = elements;
  const { daily } = payload;
  const texts = getWeatherTexts();
  const target = forecastListEl || forecastEl;
  target.replaceChildren();
  if (!daily?.time?.length) {
    forecastEl.classList.add("hidden");
    return;
  }

  const days = daily.time.slice(0, 5);
  target.replaceChildren(...days.map((isoDate: string, idx: number) => {
    const weather = getWeatherMeta(daily.weather_code?.[idx]);
    const deg = `${formatTemperature(daily.temperature_2m_max?.[idx])} / ${formatTemperature(
      daily.temperature_2m_min?.[idx],
    )}`;
    const rain = formatPercent(daily.precipitation_probability_max?.[idx]);
    return el("div", `weather-forecast-row${idx === 0 ? " weather-forecast-row--today" : ""}`,
      el("div", "weather-forecast-day",
        el("div", "weather-forecast-icon", weather.icon),
        el("div", "", el("div", "", formatDayName(isoDate, idx)), el("span", "", weather.label)),
      ),
      el("div", "weather-forecast-metrics",
        el("div", "weather-forecast-temp", deg),
        el("span", "", `${texts.precip_short}: ${rain}`),
      ),
    );
  }));
  forecastEl.classList.toggle("hidden", !days.length);
};

export const renderHourly = (elements: WeatherElements, payload: WeatherPayload) => {
  const {
    hourlyBox,
    hourlyStrip,
  } = elements;
  const texts = getWeatherTexts();
  const { current, hourly, timezone, utcOffsetSeconds } = payload;
  if (!hourly?.time?.length) {
    hourlyBox.classList.add("hidden");
    hourlyStrip.replaceChildren();
    return;
  }

  const currentDate = parseApiLocalDateTime(current?.time, utcOffsetSeconds);
  const currentTs = currentDate?.getTime() || Date.now();
  const items: { time: string; temp: string; prob: string; weather: { icon: any; label: any; }; }[] = [];

  hourly.time.forEach((isoTime: string, idx: number) => {
    if (items.length >= 24) return;
    const hourDate = parseApiLocalDateTime(isoTime, utcOffsetSeconds);
    if (!hourDate) return;
    if (hourDate.getTime() < currentTs - 60 * 60 * 1000) return;
    items.push({
      time: formatClock(hourDate, timezone),
      temp: formatTemperature(hourly.temperature_2m?.[idx]),
      prob: formatPercent(hourly.precipitation_probability?.[idx] ?? hourly.precipitation?.[idx]),
      weather: getWeatherMeta(hourly.weather_code?.[idx]),
    });
  });

  if (!items.length) {
    hourlyBox.classList.add("hidden");
    hourlyStrip.replaceChildren();
    return;
  }

  hourlyStrip.replaceChildren(...items.map((item) => el("div", "weather-hourly-chip",
    el("div", "weather-hourly-time", item.time),
    el("div", "weather-hourly-icon", item.weather.icon),
    el("div", "weather-hourly-temp", item.temp),
    el("div", "weather-hourly-rain", `${item.prob} ${texts.rain_suffix}`),
  )));
  hourlyBox.classList.remove("hidden");
};
