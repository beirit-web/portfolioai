/** Tips for clothes and plants from the next hours. */
import type { HourlyItem } from "./hourly.ts";

const isWetHour = (item: HourlyItem) => Number.isFinite(item.precipitation) && item.precipitation >= 0.1;

const isSnowHour = (item: HourlyItem) => [71, 73, 75, 77, 85, 86].includes(Number(item.weatherCode));

/** First hour with freezing rain, snow near zero, or frost after rain. */
export const findIceIndex = (items: HourlyItem[]) => {
  let wetBefore = false;
  return items.findIndex((item) => {
    const wet = isWetHour(item) || isSnowHour(item);
    wetBefore ||= wet;
    if ([56, 57, 66, 67].includes(Number(item.weatherCode))) return true;
    if (!Number.isFinite(item.temp)) return false;
    return (wet && item.temp <= 1) || (wetBefore && item.temp <= 0);
  });
};

export const getClothingTip = (items: HourlyItem[], texts: Record<string, string>) => {
  const apparent = items.map((item) => item.apparent).filter(Number.isFinite);
  if (!apparent.length) return "";
  const coldest = Math.min(...apparent);
  const parts = [
    coldest <= 0 ? texts.clothing_winter
      : coldest <= 10 ? texts.clothing_warm
        : coldest <= 16 ? texts.clothing_light_jacket
          : texts.clothing_light,
  ];
  if (items.some((item) => !isSnowHour(item) && (item.probability >= 45 || item.precipitation >= 0.2))) {
    parts.push(texts.clothing_umbrella);
  }
  if (findIceIndex(items) >= 0 || items.some(isSnowHour)) parts.push(texts.clothing_shoes);
  if (items.some((item) => item.uv >= 3)) parts.push(texts.clothing_sun);
  const tip = parts.join(", ");
  return tip.charAt(0).toUpperCase() + tip.slice(1);
};

export const getGardenTip = (items: HourlyItem[], texts: Record<string, string>) => {
  const temps = items.map((item) => item.temp).filter(Number.isFinite);
  if (!temps.length) return "";
  const warmest = Math.max(...temps);
  const rainTotal = items.reduce((sum, item) => sum + (Number.isFinite(item.precipitation) ? item.precipitation : 0), 0);
  const tips = [];
  // Ground frost can form while the air at 2 m is still slightly above zero.
  if (Math.min(...temps) <= 2) tips.push(texts.garden_frost);
  if (items.some((item) => item.wind >= 40)) tips.push(texts.garden_wind);
  tips.push(
    rainTotal >= 5 ? texts.garden_no_watering
      : warmest >= 25 ? texts.garden_hot
        : warmest >= 10 ? texts.garden_check
          : texts.garden_cool,
  );
  return tips.join(" ");
};
