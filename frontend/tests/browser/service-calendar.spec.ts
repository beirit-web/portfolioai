import { test, expect } from "@playwright/test";
import { blockExternalRequests } from "./helpers/network.ts";
import { withoutEmbeddedProjects } from "./helpers/portfolioConfig.ts";

test.beforeEach(async ({ context, baseURL, page }) => {
  await blockExternalRequests(context, baseURL);
  await page.clock.setFixedTime(new Date("2028-01-31T12:00:00+01:00"));
  await page.route("**/api/calendar-availability/**", route => {
    const month = new URL(route.request().url()).searchParams.get("month");
    const [year, number] = month.split("-").map(Number);
    const days: Record<string, string | null> = {};
    for (let day = 1; day <= new Date(year, number, 0).getDate(); day++) {
      const weekday = new Date(year, number - 1, day).getDay();
      days[`${month}-${String(day).padStart(2, "0")}`] = [0, 6].includes(weekday) ? null : weekday === 4 ? "12:40" : weekday === 2 ? "11:15" : "09:00";
    }
    return route.fulfill({ json: { month, days } });
  });
});

test("calendar is visible, handles month boundaries and never calls booking APIs", async ({ page }, testInfo) => {
  const requests: string[] = [];
  page.on("request", request => {
    if (/\/api\/events|\/termin\//.test(request.url()) || request.method() !== "GET") requests.push(request.url());
  });
  await page.goto("/projekte/sprachdienstleistungen/");
  const calendar = page.locator("service-calendar");
  await expect(calendar).toHaveAttribute("data-ready", "true");
  await expect(calendar.getByRole("heading", { name: "Terminkalender", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Terminkalender ansehen" }).click();
  await expect(calendar.locator(".month-label")).toHaveText("Januar 2028");
  await calendar.getByRole("button", { name: "Nächster Monat" }).click();
  await expect(calendar.locator('[data-date="2028-02-29"]')).toBeVisible();
  await calendar.locator('[data-date="2028-02-03"]').click();
  // The server provides only availability; the browser never receives individual appointments.
  await expect(calendar.locator(".availability")).toHaveText("Frei ab 12:40 Uhr");
  await expect(calendar.locator(".events, .time, .hint")).toHaveCount(0);
  await expect(calendar.locator(".agenda")).not.toContainText(/08:00|09:00|10:40|11:40|Dolmetschen|Telefon|Videokonferenz/);
  await calendar.locator('[data-date="2028-02-03"]').press("ArrowRight");
  await expect(calendar.locator('[data-date="2028-02-04"]')).toBeFocused();
  await expect(calendar.locator(".availability")).toHaveText("Frei ab 09:00 Uhr");
  await calendar.locator('[data-date="2028-02-05"]').click();
  await expect(calendar.locator(".availability")).toHaveText("Nicht verfügbar");
  await calendar.locator('[data-date="2028-02-01"]').click();
  await expect(calendar.locator(".availability")).toHaveText("Frei ab 11:15 Uhr");
  await calendar.getByRole("button", { name: "Heute", exact: true }).click();
  await calendar.getByRole("button", { name: "Vorheriger Monat" }).click();
  await expect(calendar.locator(".month-label")).toHaveText("Dezember 2027");
  await calendar.getByRole("button", { name: "Nächster Monat" }).click();
  await expect(calendar.locator(".month-label")).toHaveText("Januar 2028");
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await calendar.screenshot({ path: testInfo.outputPath("calendar.png") });
});

test("calendar also loads in the client fallback and follows language changes", async ({ page }) => {
  await withoutEmbeddedProjects(page);
  await page.route("**/projekte/sprachdienstleistungen", async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace(" data-project-detail-rendered>", " data-client-fallback-test>") });
  });
  await page.route("**/api/projects/", route => route.fulfill({ status: 503, json: {} }));
  await page.goto("/projekte/sprachdienstleistungen");
  const calendar = page.locator("service-calendar");
  await expect(calendar).toHaveAttribute("data-ready", "true");
  await expect(page.locator("[data-project-detail-rendered]")).toHaveCount(0);
  await page.evaluate(() => { document.documentElement.lang = "ru"; });
  await expect(calendar.getByRole("heading", { name: "Календарь встреч" })).toBeVisible();
  await calendar.getByRole("button", { name: "Следующий месяц" }).click();
  await calendar.locator('[data-date="2028-02-03"]').click();
  await expect(calendar.locator(".availability")).toHaveText("Свободно с 12:40");
  await page.evaluate(() => { document.documentElement.lang = "uk"; });
  await expect(calendar.getByRole("heading", { name: "Календар зустрічей" })).toBeVisible();
  await expect(calendar.locator(".notice")).toContainText("Демо-календар");
  await expect(calendar.locator(".availability")).toHaveText("Вільно з 12:40");
});


test("calendar fails closed when availability cannot be loaded and retries", async ({ page }) => {
  let fail = true;
  await page.route("**/api/calendar-availability/**", route => {
    if (fail) return route.fulfill({ status: 503, json: { error: "availability_unavailable" } });
    return route.fallback();
  });
  await page.goto("/projekte/sprachdienstleistungen/");
  const calendar = page.locator("service-calendar");
  await expect(calendar.locator(".availability")).toHaveText("Verfügbarkeit derzeit nicht abrufbar.");
  await expect(calendar.locator(".day.free")).toHaveCount(0);
  fail = false;
  await calendar.getByRole("button", { name: "Erneut versuchen" }).click();
  await expect(calendar.locator(".availability")).toHaveText("Frei ab 09:00 Uhr");
});
