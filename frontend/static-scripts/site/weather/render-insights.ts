/** Summary, tips, rain window and sun times. */
import type { WeatherPayload } from "./types.ts";
import { getWeatherTexts } from "./texts.ts";
import { optionalNumber, parseApiLocalDateTime, formatClock, formatPercent, formatDurationHours } from "./format.ts";
import type { WeatherElements } from "./elements.ts";
import { getHourlySnapshot, getUpcomingHourlyItems, getRainWindow } from "./hourly.ts";
import { findIceIndex, getClothingTip, getGardenTip } from "./tips.ts";
import { getClockChangeTip, getDaylightTip, getSunTurnTip } from "./sun.ts";

const renderTip = (element: HTMLElement | null | undefined, label: string, tip: string) => {
  if (!element) return;
  const title = document.createElement("strong");
  title.textContent = `${label}:`;
  element.replaceChildren(title, ` ${tip}`);
  element.hidden = !tip;
};

export const renderInsights = (elements: WeatherElements, payload: WeatherPayload) => {
  const {
    weatherInsightsEl,
    weatherSummaryLabelEl,
    weatherSummaryTextEl,
    clothingTipEl,
    gardenTipEl,
    clockChangeTipEl,
    daylightTipEl,
    sunTurnTipEl,
    rainWindowLabelEl,
    rainWindowValueEl,
    rainWindowHintEl,
    sunTimesLabelEl,
    sunTimesValueEl,
    sunTimesHintEl,
  } = elements;
  if (
    !weatherInsightsEl ||
    !weatherSummaryTextEl ||
    !rainWindowValueEl ||
    !rainWindowHintEl ||
    !sunTimesValueEl ||
    !sunTimesHintEl
  ) {
    return;
  }

  const texts = getWeatherTexts();
  const { current, daily, timezone, utcOffsetSeconds } = payload;
  const rainWindow = getRainWindow(payload);
  const currentSnapshot = getHourlySnapshot(current?.time, payload.hourly, utcOffsetSeconds);
  const precipChance =
    currentSnapshot.probability ??
    daily?.precipitation_probability_max?.[0] ??
    null;
  const wind = optionalNumber(current?.wind_speed_10m);
  const uv = optionalNumber(current?.uv_index ?? daily?.uv_index_max?.[0]);
  const apparent = optionalNumber(current?.apparent_temperature ?? current?.temperature_2m);
  const summary = [];
  const dayItems = getUpcomingHourlyItems(payload, 24);
  const nextItems = dayItems.slice(0, 12);
  const iceIndex = findIceIndex(nextItems);

  if (iceIndex >= 0) {
    summary.push(iceIndex === 0 ? texts.summary_ice : `${texts.summary_ice_from}\u00a0${nextItems[iceIndex].time}`);
  }
  if (optionalNumber(precipChance) >= 55) {
    summary.push(texts.summary_rain_now);
  } else if (rainWindow.hasRain) {
    summary.push(`${texts.summary_dry_until} ${rainWindow.start.time}`);
  }
  if (Number.isFinite(wind) && wind >= 28) summary.push(texts.summary_wind);
  if (Number.isFinite(uv) && uv >= 6) summary.push(texts.summary_uv);
  if (Number.isFinite(apparent) && apparent <= 6) summary.push(texts.summary_cold);
  if (Number.isFinite(apparent) && apparent >= 29) summary.push(texts.summary_hot);

  if (weatherSummaryLabelEl) weatherSummaryLabelEl.textContent = texts.summary_title;
  const hasSummaryData = [wind, uv, apparent].some(Number.isFinite) || rainWindow.available;
  weatherSummaryTextEl.textContent = summary.slice(0, 3).join(" • ") || (hasSummaryData ? texts.summary_default : texts.health_unavailable);

  renderTip(clockChangeTipEl, texts.clock_change, getClockChangeTip(payload, texts));
  renderTip(daylightTipEl, texts.daylight, getDaylightTip(payload, texts));
  renderTip(sunTurnTipEl, texts.sun_turn, getSunTurnTip(payload, texts));
  renderTip(clothingTipEl, texts.tip_clothing, getClothingTip(nextItems, texts));
  renderTip(gardenTipEl, texts.tip_garden, getGardenTip(dayItems, texts));

  if (rainWindowLabelEl) rainWindowLabelEl.textContent = texts.rain_window_title;
  if (rainWindow.hasRain) {
    rainWindowValueEl.textContent =
      rainWindow.start.time === rainWindow.end.time
        ? rainWindow.start.time
        : `${rainWindow.start.time}–${rainWindow.end.time}`;
  } else {
    rainWindowValueEl.textContent = rainWindow.available ? texts.rain_window_dry : texts.health_unavailable;
  }
  rainWindowHintEl.textContent =
    rainWindow.peak?.probability >= 0
      ? `${texts.rain_window_peak}: ${rainWindow.peak.time} (${formatPercent(rainWindow.peak.probability)})`
      : "";

  const sunrise = parseApiLocalDateTime(daily?.sunrise?.[0], utcOffsetSeconds);
  const sunset = parseApiLocalDateTime(daily?.sunset?.[0], utcOffsetSeconds);
  if (sunTimesLabelEl) sunTimesLabelEl.textContent = texts.sun_times_title;
  sunTimesValueEl.textContent =
    `${texts.sunrise}:\u00a0${formatClock(sunrise, timezone)} • ` +
    `${texts.sunset}:\u00a0${formatClock(sunset, timezone)}`;
  const daylightMs =
    sunrise && sunset && sunset.getTime() > sunrise.getTime()
      ? sunset.getTime() - sunrise.getTime()
      : null;
  sunTimesHintEl.textContent =
    daylightMs !== null
      ? `${texts.daylight_hours}:\u00a0${formatDurationHours(daylightMs)}\u00a0${texts.hours_short} • ` +
        `${texts.darkness_hours}:\u00a0${formatDurationHours(24 * 60 * 60 * 1000 - daylightMs)}\u00a0${texts.hours_short}`
      : timezone || "";

  weatherInsightsEl.classList.remove("hidden");
};
