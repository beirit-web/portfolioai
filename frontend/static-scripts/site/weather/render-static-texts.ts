import { getWeatherTexts } from "./texts.ts";
import type { WeatherElements } from "./elements.ts";

/** Labels around the readings; without a payload also the waiting texts. */
export const renderStaticTexts = (elements: WeatherElements, hasPayload: boolean) => {
  const {
    cityInput,
    timeTextEl,
    windLabelEl,
    humidityLabelEl,
    uvLabelEl,
    precipLabelEl,
    pressureLabelEl,
    healthTitleEl,
    healthIntroEl,
    respiratoryTitleEl,
    respiratoryRiskEl,
    respiratoryTextEl,
    pollenTitleEl,
    pollenRiskEl,
    pollenTextEl,
    heartTitleEl,
    heartRiskEl,
    heartTextEl,
    healthBestTitleEl,
    healthBestValueEl,
    healthBestHintEl,
    healthTimelineTitleEl,
    healthTimelineIntroEl,
    healthTimelineEl,
    healthDisclaimerEl,
    hourlyTitleEl,
    weatherSummaryLabelEl,
    rainWindowLabelEl,
    sunTimesLabelEl,
  } = elements;
  const texts = getWeatherTexts();
  cityInput.placeholder = texts.search_placeholder;
  cityInput.setAttribute("aria-label", texts.search_label);
  if (windLabelEl) windLabelEl.textContent = texts.card_wind;
  if (humidityLabelEl) humidityLabelEl.textContent = texts.card_humidity;
  if (uvLabelEl) uvLabelEl.textContent = texts.card_uv;
  if (precipLabelEl) precipLabelEl.textContent = texts.card_precip;
  if (pressureLabelEl) pressureLabelEl.textContent = texts.card_pressure;
  if (healthTitleEl) healthTitleEl.textContent = texts.health_title;
  if (healthIntroEl) healthIntroEl.textContent = texts.health_intro;
  if (respiratoryTitleEl) respiratoryTitleEl.textContent = texts.respiratory_title;
  if (pollenTitleEl) pollenTitleEl.textContent = texts.pollen_title;
  if (heartTitleEl) heartTitleEl.textContent = texts.heart_title;
  if (healthBestTitleEl) healthBestTitleEl.textContent = texts.health_best_title;
  if (healthTimelineTitleEl) healthTimelineTitleEl.textContent = texts.health_timeline_title;
  if (healthTimelineIntroEl) healthTimelineIntroEl.textContent = texts.health_timeline_intro;
  if (healthDisclaimerEl) healthDisclaimerEl.textContent = texts.health_disclaimer;
  if (!hasPayload) {
    [respiratoryRiskEl, pollenRiskEl, heartRiskEl].forEach((element) => {
      delete element.dataset.level;
      element.textContent = texts.health_loading;
    });
    respiratoryTextEl.textContent = texts.respiratory_checking;
    pollenTextEl.textContent = texts.pollen_checking;
    heartTextEl.textContent = texts.heart_checking;
    healthBestValueEl.textContent = texts.health_best_loading;
    healthBestHintEl.textContent = texts.health_best_checking;
    healthTimelineEl.replaceChildren();
  }
  if (hourlyTitleEl) hourlyTitleEl.textContent = texts.hourly_title;
  if (weatherSummaryLabelEl) weatherSummaryLabelEl.textContent = texts.summary_title;
  if (rainWindowLabelEl) rainWindowLabelEl.textContent = texts.rain_window_title;
  if (sunTimesLabelEl) sunTimesLabelEl.textContent = texts.sun_times_title;
  if (!hasPayload && timeTextEl) timeTextEl.textContent = texts.default_not_loaded;
};
