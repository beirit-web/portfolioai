const { test, expect } = require("@playwright/test");
const { blockExternalRequests } = require("./helpers/network.cjs");
const { withoutEmbeddedProjects } = require("./helpers/portfolioConfig.cjs");

test.beforeEach(async ({ context, baseURL, page }) => {
  await blockExternalRequests(context, baseURL);
  await page.clock.setFixedTime(new Date("2028-01-31T12:00:00+01:00"));
});

test("calendar is visible, handles month boundaries and never calls booking APIs", async ({ page }, testInfo) => {
  const requests = [];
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
  await expect(calendar.locator(".events li")).toHaveCount(2);
  await expect(calendar.locator(".agenda")).toContainText("Dolmetschen vor Ort");
  await calendar.locator('[data-date="2028-02-03"]').press("ArrowRight");
  await expect(calendar.locator('[data-date="2028-02-04"]')).toBeFocused();
  await expect(calendar.locator(".agenda")).toContainText("Beispiel-Verfügbarkeit");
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
  await page.evaluate(() => { document.documentElement.lang = "uk"; });
  await expect(calendar.getByRole("heading", { name: "Календар зустрічей" })).toBeVisible();
  await expect(calendar.locator(".notice")).toContainText("вигадані");
});
