/** Health guidance and the best time to go outside. */
import type { WeatherPayload } from "./types.ts";
import { getCurrentLang, getCurrentLocale, getWeatherTexts } from "./texts.ts";
import { optionalNumber, formatClock, formatTemperature } from "./format.ts";
import type { WeatherElements } from "./elements.ts";
import { airQualityLabel, fineDustLabel, getHealthHourlyItems } from "./health.ts";
import { el } from "./dom.ts";

export const renderHealthGuidance = (elements: WeatherElements, payload: WeatherPayload) => {
  const {
    respiratoryRiskEl,
    respiratoryTextEl,
    pollenRiskEl,
    pollenTextEl,
    heartRiskEl,
    heartTextEl,
  } = elements;
  const texts = getWeatherTexts();
  const air = payload?.airQuality || {};
  const aqi = optionalNumber(air.european_aqi);
  const pm25 = optionalNumber(air.pm2_5);
  const apparent = optionalNumber(
    payload?.current?.apparent_temperature ?? payload?.current?.temperature_2m,
  );

  const setRisk = (element: HTMLElement, level: string, label: string) => {
    element.dataset.level = level;
    element.textContent = label;
  };

  if (Number.isFinite(aqi) || Number.isFinite(pm25)) {
    const level = Number.isFinite(aqi)
      ? aqi > 60
        ? "high"
        : aqi > 40
          ? "elevated"
          : "low"
      : pm25 > 50
        ? "high"
        : pm25 > 15
          ? "elevated"
          : "low";
    const details = [
      Number.isFinite(aqi) ? `${texts.air_quality}: ${airQualityLabel(aqi)}.` : "",
      Number.isFinite(pm25) ? `${texts.fine_dust}: ${fineDustLabel(pm25)}.` : "",
    ].filter(Boolean).join(" ");
    setRisk(
      respiratoryRiskEl,
      level,
      level === "high"
        ? texts.health_high
        : level === "elevated"
          ? texts.health_elevated
          : texts.health_low,
    );
    respiratoryTextEl.textContent = `${details} ${
      level === "high"
        ? texts.respiratory_high
        : level === "elevated"
          ? texts.respiratory_elevated
          : texts.respiratory_low
    }`;
  } else {
    setRisk(respiratoryRiskEl, "unavailable", texts.health_unavailable);
    respiratoryTextEl.textContent = texts.respiratory_unavailable;
  }

  const pollenNames: Record<string, Record<string, string>> = {
    de: { alder_pollen: "Erle", birch_pollen: "Birke", grass_pollen: "Gräser", mugwort_pollen: "Beifuß", ragweed_pollen: "Ambrosia" },
    ru: { alder_pollen: "ольха", birch_pollen: "берёза", grass_pollen: "травы", mugwort_pollen: "полынь", ragweed_pollen: "амброзия" },
    uk: { alder_pollen: "вільха", birch_pollen: "береза", grass_pollen: "трави", mugwort_pollen: "полин", ragweed_pollen: "амброзія" },
  };
  const pollenLabels = pollenNames[getCurrentLang()];
  const pollenValues = Object.entries(pollenLabels)
    .map(([key, label]) => ({ label, value: optionalNumber(air[key]) }))
    .filter((item) => Number.isFinite(item.value));
  const strongestPollen = pollenValues.sort((a, b) => b.value - a.value)[0];

  if (!strongestPollen) {
    setRisk(pollenRiskEl, "unavailable", texts.health_unavailable);
    pollenTextEl.textContent = texts.pollen_unavailable;
  } else if (strongestPollen.value <= 0.1) {
    setRisk(pollenRiskEl, "low", texts.health_low);
    pollenTextEl.textContent = texts.pollen_low;
  } else {
    setRisk(pollenRiskEl, "elevated", texts.health_elevated);
    pollenTextEl.textContent = `${texts.pollen_in_air}: ${strongestPollen.label}. ${texts.pollen_present}`;
  }

  if (!Number.isFinite(apparent)) {
    setRisk(heartRiskEl, "unavailable", texts.health_unavailable);
    heartTextEl.textContent = texts.heart_unavailable;
  } else {
    const isHigh = apparent >= 32 || apparent <= -5;
    const isElevated = apparent >= 27 || apparent <= 5;
    const level = isHigh ? "high" : isElevated ? "elevated" : "low";
    const message = apparent >= 32
      ? texts.heart_heat_high
      : apparent >= 27
        ? texts.heart_heat
        : apparent <= -5
          ? texts.heart_cold_high
          : apparent <= 5
            ? texts.heart_cold
            : texts.heart_low;
    setRisk(
      heartRiskEl,
      level,
      level === "high"
        ? texts.health_high
        : level === "elevated"
          ? texts.health_elevated
          : texts.health_low,
    );
    heartTextEl.textContent = `${texts.feels_like}: ${formatTemperature(apparent)}. ${message}`;
  }
};

export const renderHealthPlanner = (elements: WeatherElements, payload: WeatherPayload) => {
  const {
    healthBestValueEl,
    healthBestHintEl,
    healthTimelineEl,
  } = elements;
  const texts = getWeatherTexts();
  const items = getHealthHourlyItems(payload);
  if (!items.length) {
    healthBestValueEl.textContent = texts.health_unavailable;
    healthBestHintEl.textContent = texts.health_timeline_empty;
    healthTimelineEl.textContent = texts.health_timeline_empty;
    return;
  }

  const levelLabel = (level: string) =>
    level === "unavailable" ? texts.health_unavailable : level === "high"
      ? texts.health_level_high
      : level === "elevated"
        ? texts.health_level_elevated
        : texts.health_level_low;
  const timelineItems = items.filter((_, index) => index % 3 === 0).slice(0, 8);
  healthTimelineEl.replaceChildren(...timelineItems.map((item) => {
    const level = el("div", "weather-health-hour__level",
      el("span", "weather-health-hour__label", `${texts.health_timeline_load}:`), ` ${levelLabel(item.level)}`);
    level.dataset.level = item.level;
    const reason = item.level === "elevated" || item.level === "high"
      ? [el("div", "weather-health-hour__reason",
        `${texts.health_timeline_reason}: ${item.reasons.map((key) => texts[key]).join(", ")}`)]
      : [];
    return el("div", "weather-health-hour",
      el("div", "weather-health-hour__time", formatClock(item.date, payload.timezone)),
      level,
      ...reason,
      el("div", "weather-health-hour__detail",
        `${texts.air_short}: ${Number.isFinite(item.aqi) ? airQualityLabel(item.aqi) : "--"}`),
      el("div", "weather-health-hour__detail",
        `${texts.health_timeline_pollen}: ${Number.isFinite(item.pollen) ? (item.pollen > 0.1 ? texts.answer_yes : texts.answer_no) : "--"}`),
    );
  }));

  const candidateWindows = items
    .slice(0, -2)
    .map((item, index) => ({
      start: item,
      end: items[index + 2],
      score: (item.score + items[index + 1].score) / 2,
      complete: item.complete && items[index + 1].complete && items[index + 2].complete,
    }))
    .filter((window) => window.complete && window.start.hour >= 6 && window.start.hour <= 20)
    .sort((a, b) => a.score - b.score);
  const best = candidateWindows[0];

  if (!best) {
    healthBestValueEl.textContent = texts.health_unavailable;
    healthBestHintEl.textContent = texts.health_timeline_empty;
    return;
  }

  const dayLabel = new Intl.DateTimeFormat(getCurrentLocale(), {
    weekday: "short",
    timeZone: payload.timezone || undefined,
  }).format(best.start.date);
  healthBestValueEl.textContent =
    `${dayLabel}, ${formatClock(best.start.date, payload.timezone)}–${formatClock(best.end.date, payload.timezone)}`;
  healthBestHintEl.textContent =
    best.score >= 55 ? texts.health_best_caution : texts.health_best_hint;
};
