import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { blockExternalRequests } from "./helpers/network.ts";
import { gate } from "./helpers/async.ts";

// Fixed API dates keep forecasts independent of the machine's clock and timezone.
const hours = Array.from({ length: 24 }, (_, index) =>
  new Date(Date.UTC(2026, 9, 6, 9 + index)).toISOString().slice(0, 16));
const days = Array.from({ length: 5 }, (_, index) => `2026-10-${String(6 + index).padStart(2, "0")}`);
const repeat = (value: number) => hours.map(() => value);
const forecast = {
  timezone: "Europe/Berlin",
  utc_offset_seconds: 7200,
  current: {
    time: hours[0],
    temperature_2m: 18.4,
    apparent_temperature: 18,
    relative_humidity_2m: 63,
    precipitation: 0,
    weather_code: 2,
    wind_speed_10m: 12.4,
    wind_direction_10m: 270,
    pressure_msl: 1016.4,
    uv_index: 3,
  },
  hourly: {
    time: hours,
    temperature_2m: hours.map((_, index) => 18 + index % 4),
    apparent_temperature: repeat(18),
    precipitation_probability: hours.map((_, index) => index % 6 * 10),
    precipitation: repeat(0),
    weather_code: repeat(2),
    wind_speed_10m: repeat(12),
    uv_index: repeat(3),
  },
  daily: {
    time: days,
    weather_code: [2, 0, 61, 3, 2],
    temperature_2m_max: [22, 21, 20, 19, 18],
    temperature_2m_min: [11, 10, 9, 8, 7],
    precipitation_probability_max: [20, 30, 40, 50, 60],
    uv_index_max: [3, 3, 2, 2, 2],
    sunrise: days.map(day => `${day}T07:20`),
    sunset: days.map(day => `${day}T18:45`),
  },
};
const airQuality = {
  current: {
    european_aqi: 25,
    pm2_5: 8,
    alder_pollen: 0,
    birch_pollen: 0,
    grass_pollen: 0,
    mugwort_pollen: 0,
    ragweed_pollen: 0,
  },
  hourly: {
    time: hours,
    european_aqi: repeat(25),
    pm2_5: repeat(8),
    alder_pollen: repeat(0),
    birch_pollen: repeat(0),
    grass_pollen: repeat(0),
    mugwort_pollen: repeat(0),
    ragweed_pollen: repeat(0),
  },
};

async function mockWeather(context: BrowserContext, baseURL: string, {
  failForecastOnce = false, forecastData = forecast, airQualityData = airQuality,
} = {}) {
  const origin = new URL(baseURL).origin;
  const requests = { cities: [] as string[], forecasts: 0, airQuality: 0 };
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    const headers = { "Access-Control-Allow-Origin": origin };
    if (url.hostname === "geocoding-api.open-meteo.com" && url.pathname === "/v1/search") {
      const city = url.searchParams.get("name");
      requests.cities.push(city);
      return route.fulfill({ headers, json: { results: [{
        name: city,
        admin1: city === "Berlin" ? "Berlin" : "Niedersachsen",
        country: "Deutschland",
        latitude: 52.52,
        longitude: 13.405,
      }] } });
    }
    if (url.hostname === "api.open-meteo.com" && url.pathname === "/v1/forecast") {
      requests.forecasts++;
      if (failForecastOnce && requests.forecasts === 1) {
        return route.fulfill({ headers, status: 503, json: { error: true, reason: "Simulierter Ausfall" } });
      }
      return route.fulfill({ headers, json: forecastData });
    }
    if (url.hostname === "air-quality-api.open-meteo.com" && url.pathname === "/v1/air-quality") {
      requests.airQuality++;
      return route.fulfill({ headers, json: airQualityData });
    }
    return route.abort();
  });
  return requests;
}

test.beforeEach(async ({ page }) => {
  page.browserErrors = [];
  page.on("pageerror", error => page.browserErrors.push(error.message));
});

test.afterEach(async ({ page }) => {
  expect(page.browserErrors, "Uncaught browser errors").toEqual([]);
});

async function openWeather(page: Page) {
  const response = await page.goto("/botanic/wetter/");
  expect(response.status()).toBe(200);
  await expect(page.getByRole("navigation", { name: "Botanic", exact: true }).getByRole("link", { name: "Wetter", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.locator(".app-header")).toContainText("ENBT Botanic");
  await expect(page.getByRole("heading", { name: "Wetter für Garten & Pflanzen", exact: true })).toBeVisible();
  await expect(page.locator(".weather-widget")).toHaveAttribute("data-weather-widget-initialized", "true");
}

test("weather starts from server HTML without a React module waterfall", async ({ page, context, baseURL }) => {
  const scripts: string[] = [];
  page.on("request", request => {
    if (request.resourceType() === "script") scripts.push(request.url());
  });
  await mockWeather(context, baseURL);
  const response = await page.goto("/botanic/wetter/");
  const html = await response.text();
  expect(html).toContain('id="weatherPageTitle"');
  expect(html).toContain('id="cityInput"');
  await expect(page.locator(".weather-widget")).toHaveAttribute("data-status", "updated_live");
  expect(scripts.filter(url => url.includes("weather-widget.js"))).toHaveLength(1);
  expect(scripts.some(url => url.includes("/portfolio-dist/") && /\.js(?:\?|$)/.test(url))).toBe(false);
  await expect(page.locator('script[src*="weather-widget.js"]')).toHaveAttribute("defer", "");
});

test("weather warns of ice after rain and protects plants from frost", async ({ page, context, baseURL }) => {
  await mockWeather(context, baseURL, { forecastData: {
    ...forecast,
    current: { ...forecast.current, temperature_2m: 3, apparent_temperature: 1, uv_index: 0 },
    hourly: {
      ...forecast.hourly,
      temperature_2m: hours.map((_, index) => index < 4 ? 3 : -1),
      apparent_temperature: hours.map((_, index) => index < 4 ? 1 : -4),
      precipitation_probability: hours.map((_, index) => index < 3 ? 90 : 0),
      precipitation: hours.map((_, index) => index < 3 ? 2 : 0),
      uv_index: repeat(0),
    },
  } });
  await openWeather(page);
  await expect(page.locator("#weatherSummaryText")).toHaveText("Glätte möglich ab 13:00 • Regen aktuell möglich • Kaltes Wetter");
  await expect(page.locator("#clothingTip")).toHaveText("Kleidung: Warme Jacke, Mütze und Handschuhe, Regenschirm, feste Schuhe");
  await expect(page.locator("#gardenTip")).toHaveText("Garten: Frostempfindliche Pflanzen schützen. Gießen im Freien nicht nötig.");
});

for (const [locale, city, air, clothing, clock, daylight, turn] of [
  ["ru-RU", "Гамбург", "Качество воздуха: нормально.", "Одежда: Лёгкая одежда, зонт, защита от солнца", "Часы переводят назад с 03:00 на 02:00.", "Зимнее солнцестояние — пн, 21 декабря 2026 г. После него дни снова становятся длиннее.", "Примерно с 14 декабря солнце снова садится позже."],
  ["uk-UA", "Гамбург", "Якість повітря: прийнятно.", "Одяг: Легкий одяг, парасолька, захист від сонця", "Годинник переводять назад з 03:00 на 02:00.", "Зимове сонцестояння — пн, 21 грудня 2026 р. Після нього дні знову стають довшими.", "Приблизно з 14 грудня сонце знову заходить пізніше."],
]) {
  test.describe(`weather in ${locale}`, () => {
    test.use({ locale });
    test("follows the browser language without a language button", async ({ page, context, baseURL }) => {
      const requests = await mockWeather(context, baseURL);
      await page.goto("/botanic/wetter/");
      await expect(page.locator(".weather-widget")).toHaveAttribute("data-status", "updated_live");
      await expect(page.locator("html")).toHaveAttribute("lang", locale.slice(0, 2));
      await expect(page.locator("#cityInput")).toHaveValue(city);
      await expect(page.locator("#respiratoryText")).toContainText(air);
      await expect(page.locator("#clothingTip")).toHaveText(clothing);
      await expect(page.locator("#clockChangeTip")).toContainText(clock);
      await expect(page.locator("#daylightTip")).toContainText(daylight);
      await expect(page.locator("#sunTurnTip")).toContainText(turn);
      // "Гамбург" finds only places in the USA in the Ukrainian place data.
      expect(requests.cities).toEqual([locale === "uk-UA" ? "Гамбурґ" : "Гамбург"]);
      await expect(page.locator("body")).not.toContainText(/[äöüß]|Wetter|Regen|km\/h|hPa/);
    });
  });
}

test("weather shell and source attribution are visible without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    await blockExternalRequests(context, baseURL);
    const page = await context.newPage();
    await page.goto(`${baseURL}/botanic/wetter/`);
    await expect(page.getByRole("heading", { name: "Wetter für Garten & Pflanzen", exact: true })).toBeVisible();
    await expect(page.getByRole("searchbox", { name: "Ort suchen", exact: true })).toHaveValue("Hamburg");
    await expect(page.getByRole("navigation", { name: "Gesundheitsquellen", exact: true })).toContainText("DWD Pollen");
    const notice = page.locator("noscript .care-notice");
    await expect(notice).toHaveText("Bitte aktivieren Sie JavaScript, um Wetterdaten nach Ort abzurufen.");
    await expect(notice).toBeVisible();
  } finally {
    await context.close();
  }
});

test("weather flow loads a searched city with current, hourly and five-day forecasts", async ({ page, context, baseURL }, testInfo) => {
  const requests = await mockWeather(context, baseURL);
  await openWeather(page);
  await expect(page.locator(".weather-widget")).toHaveAttribute("data-status", "updated_live");
  const search = page.getByRole("searchbox", { name: "Ort suchen", exact: true });
  await search.fill("Berlin");
  await search.press("Enter");
  await expect(page.locator("#cityName")).toHaveText("Berlin");
  await expect(page.locator("#statusMsg")).toContainText("Aktualisiert");
  await expect(page.locator("#tempNow")).toHaveText("18°");
  await expect(page.locator("#miniNow")).toHaveText("Max: 22° • Min: 11°");
  await expect(page.locator("#windValue")).toHaveText("12 km/h · W");
  await expect(page.locator("#humValue")).toHaveText("63 %");
  await expect(page.locator("#pressureValue")).toHaveText("1016 hPa");
  await expect(page.locator("#clothingTip")).toHaveText("Kleidung: Leichte Kleidung, Regenschirm, Sonnenschutz");
  await expect(page.locator("#gardenTip")).toHaveText("Garten: Erde prüfen, bei Trockenheit gießen.");
  await expect(page.locator("#clockChangeTip")).toHaveText("Zeitumstellung: So., 25. Oktober 2026. Die Uhr wird von 03:00 auf 02:00 zurückgestellt.");
  await expect(page.locator("#daylightTip")).toHaveText("Tageslicht: Wintersonnenwende am Mo., 21. Dezember 2026. Danach werden die Tage wieder länger.");
  // The clock times of sunset and sunrise turn days before and after the solstice.
  await expect(page.locator("#sunTurnTip")).toHaveText("Morgens & abends: Ab etwa 14. Dezember geht die Sonne wieder später unter. Ab etwa 30. Dezember geht die Sonne wieder früher auf.");
  await expect(page.locator("#respiratoryText")).toContainText("Luftqualität: ordentlich. Feinstaub: wenig.");
  await expect(page.locator("#healthTimeline .weather-health-hour").first()).toContainText("Luft: ordentlich");
  await expect(page.locator("#healthTimeline .weather-health-hour").first()).toContainText("Belastung:");
  await expect(page.locator(".weather-health")).not.toContainText(/AQI|PM2|µg|Körner/);
  await expect(page.locator("#respiratoryRisk")).toHaveAttribute("data-level", "low");
  await expect(page.locator("#healthTimeline .weather-health-hour")).toHaveCount(8);

  await expect(page.locator("#hourlyBox")).toBeVisible();
  const hourly = page.locator("#hourlyStrip .weather-hourly-chip");
  await expect(hourly).toHaveCount(24);
  await expect(hourly.first().locator(".weather-hourly-time")).toHaveText("09:00");
  await expect(hourly.first().locator(".weather-hourly-temp")).toHaveText("18°");
  await expect(hourly.last().locator(".weather-hourly-time")).toHaveText("08:00");
  await expect(hourly.last().locator(".weather-hourly-rain")).toHaveText("50 % Regen");

  await expect(page.locator("#forecast")).toBeVisible();
  const daily = page.locator("#forecastList .weather-forecast-row");
  await expect(daily).toHaveCount(5);
  await expect(daily.first()).toContainText("Heute");
  await expect(daily.first().locator(".weather-forecast-temp")).toHaveText("22° / 11°");
  await expect(daily.last().locator(".weather-forecast-temp")).toHaveText("18° / 7°");
  await expect(daily.last()).toContainText("Regen: 60 %");
  expect(requests.cities).toContain("Berlin");
  expect(requests.airQuality).toBeGreaterThanOrEqual(2);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width + 1);
  await expect(page.locator("body")).not.toHaveClass(/weather-page/);
  await page.evaluate(() => document.fonts.ready);
  await testInfo.attach("weather-success-preview", {
    body: await page.screenshot({
      path: testInfo.outputPath(`${testInfo.project.name}-weather-success.png`),
      fullPage: true,
      animations: "disabled",
    }),
    contentType: "image/png",
  });
});

test("missing weather readings stay unavailable instead of becoming zero or a favorable forecast", async ({ page, context, baseURL }) => {
  // Same fields as the real answer, without a single value.
  const emptyReadings = <T extends object>(readings: T) => Object.fromEntries(Object.entries(readings).map(([key, value]) => [key,
    key === "time" ? value : Array.isArray(value) ? value.map((): null => null) : null,
  ])) as T;
  await mockWeather(context, baseURL, {
    forecastData: {
      ...forecast,
      current: emptyReadings(forecast.current),
      hourly: emptyReadings(forecast.hourly),
      daily: emptyReadings(forecast.daily),
    },
    airQualityData: {
      current: emptyReadings(airQuality.current),
      hourly: emptyReadings(airQuality.hourly),
    },
  });
  await openWeather(page);
  await expect(page.locator(".weather-widget")).toHaveAttribute("data-status", "updated_live");
  await expect(page.locator("#clothingTip")).toBeHidden();
  await expect(page.locator("#gardenTip")).toBeHidden();
  for (const selector of ["#windValue", "#humValue", "#pressureValue", "#precipValue"]) {
    await expect(page.locator(selector)).toHaveText("--");
  }
  await expect(page.locator("#uvValue")).toHaveText("k.A.");
  await expect(page.locator("#rainWindowValue")).toHaveText("Keine Daten");
  await expect(page.locator("#rainWindowHint")).toHaveText("");
  for (const selector of ["#respiratoryRisk", "#pollenRisk", "#heartRisk"]) {
    await expect(page.locator(selector)).toHaveAttribute("data-level", "unavailable");
  }
  await expect(page.locator("#healthTimeline [data-level='unavailable']")).toHaveCount(8);
  await expect(page.locator("#healthBestValue")).toHaveText("Keine Daten");
});

test("weather flow recovers from an API error using the refresh button", async ({ page, context, baseURL }) => {
  const requests = await mockWeather(context, baseURL, { failForecastOnce: true });
  await openWeather(page);
  await expect(page.locator(".weather-widget")).toHaveAttribute("data-status", "error");
  await expect(page.locator("#statusMsg")).toContainText("Wetter konnte nicht geladen werden.");
  const refresh = page.locator("#loadBtn");
  await expect(refresh).toBeEnabled();
  await refresh.click();
  await expect(page.locator(".weather-widget")).toHaveAttribute("data-status", "updated_live");
  await expect(page.locator("#statusMsg")).toContainText("Aktualisiert");
  await expect(page.locator("#tempNow")).toHaveText("18°");
  await expect(page.locator("#hourlyStrip .weather-hourly-chip")).toHaveCount(24);
  await expect(refresh).toBeEnabled();
  expect(requests.forecasts).toBe(2);
});


test("a newer city search stays busy when the previous request is aborted", async ({ page, context, baseURL }) => {
  const coordinates: string[][] = [];
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.hostname === "api.open-meteo.com") coordinates.push([url.searchParams.get("latitude"), url.searchParams.get("longitude")]);
  });
  await mockWeather(context, baseURL);
  await openWeather(page);
  await expect(page.locator(".weather-widget")).toHaveAttribute("data-status", "updated_live");
  const older = gate(), newer = gate(), olderStarted = gate(), newerStarted = gate();
  await page.route("https://geocoding-api.open-meteo.com/v1/search?*", async route => {
    const city = new URL(route.request().url()).searchParams.get("name");
    if (city !== "Berlin" && city !== "Hamburg") return route.fallback();
    (city === "Berlin" ? olderStarted : newerStarted).release();
    await (city === "Berlin" ? older : newer).ready;
    return route.fulfill({ headers: { "Access-Control-Allow-Origin": new URL(baseURL).origin }, json: { results: [{
      name: city, admin1: city, country: "Deutschland", latitude: city === "Berlin" ? 52.52 : 53.55, longitude: city === "Berlin" ? 13.405 : 9.99,
    }] } });
  });
  try {
    const search = page.getByRole("searchbox", { name: "Ort suchen", exact: true });
    await search.fill("Berlin");
    await search.press("Enter");
    await olderStarted.ready;
    const cancelled = page.waitForEvent("requestfailed", request => new URL(request.url()).searchParams.get("name") === "Berlin");
    await search.fill("Hamburg");
    await search.press("Enter");
    await newerStarted.ready;
    await cancelled;
    // Allow the aborted request's catch/finally to run before checking the UI.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(page.locator(".weather-widget-grid")).toHaveAttribute("aria-busy", "true");
    await expect(page.locator("#loadBtn")).toBeDisabled();
    older.release();
    newer.release();
    await expect(page.locator("#cityName")).toHaveText("Hamburg");
    await expect(page.locator(".weather-widget-grid")).toHaveAttribute("aria-busy", "false");
    await expect(page.locator("#loadBtn")).toBeEnabled();
    expect(coordinates).toEqual([["52.52", "13.405"], ["53.55", "9.99"]]);
  } finally {
    older.release();
    newer.release();
  }
});

test("former weather route opens Botanic and the last city survives reload", async ({ page, context, baseURL }) => {
  await mockWeather(context, baseURL);
  await page.goto("/wetter/");
  await expect(page).toHaveURL(/\/botanic\/wetter\/$/);
  const search = page.getByRole("searchbox", { name: "Ort suchen", exact: true });
  await search.fill("Berlin");
  await search.press("Enter");
  await expect(page.locator("#cityName")).toHaveText("Berlin");
  await page.reload();
  await expect(search).toHaveValue("Berlin");
  await expect(page.locator("#tempNow")).toHaveText("18°");
  await expect(page.locator("#cityName")).toHaveText("Berlin");
});


test("Botanic weather fits small phones, tablets and narrow desktops", async ({ page, context, baseURL }) => {
  await mockWeather(context, baseURL);
  for (const width of [320, 900, 1380, 1660]) {
    await page.setViewportSize({ width, height: 900 });
    await openWeather(page);
    await expect(page.locator("#tempNow")).toHaveText("18°");
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    const rect = await page.locator("#loadBtn").boundingBox();
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width).toBeLessThanOrEqual(width + 1);
    await expect(page.getByRole("navigation", { name: "Botanic", exact: true })).toBeVisible();
  }
});

test("only the last found place is remembered, not the search history", async ({ page, context, baseURL }) => {
  await mockWeather(context, baseURL);
  await page.route("https://geocoding-api.open-meteo.com/v1/search?name=Unbekanntort*", route =>
    route.fulfill({ headers: { "Access-Control-Allow-Origin": new URL(baseURL).origin }, json: {} }));
  // A visitor who still has the list from an earlier version.
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("weather_recent_searches_v1", JSON.stringify([{ query: "Leipzig", city: "Leipzig, Sachsen" }]));
    localStorage.setItem("weather_cache_v6", JSON.stringify({ entries: { leipzig: { city: "Leipzig" } } }));
  });
  await openWeather(page);
  const search = page.getByRole("searchbox", { name: "Ort suchen", exact: true });
  for (const city of ["Konstanz", "Berlin"]) {
    await search.fill(city);
    await search.press("Enter");
    await expect(page.locator("#cityName")).toContainText(city);
  }
  await search.fill("Unbekanntort");
  await search.press("Enter");
  await expect(page.locator(".weather-widget")).toHaveAttribute("data-status", "no_result");

  const stored = await page.evaluate(() => JSON.stringify(localStorage));
  expect(stored).toContain("Berlin");
  expect(stored).not.toMatch(/Leipzig|Konstanz|Unbekanntort/i);
  await expect(page.locator(".weather-command-card button")).toHaveCount(1);
  await page.reload();
  await expect(search).toHaveValue("Berlin");
  await expect(page.locator("#cityName")).toHaveText("Berlin");
});
