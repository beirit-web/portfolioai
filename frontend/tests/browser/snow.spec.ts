import { expect, test } from "@playwright/test";
import { addTestStyle } from "./helpers/styles.ts";

const SITES = { portfolio: "/", shop: "/shop/", DeutschLive: "/deutschlive/", Botanic: "/botanic/", "Botanic weather": "/botanic/wetter/", housing: "/wohnungssuche/", contracts: "/vertragsgenerator/", login: "/login/", privacy: "/datenschutz/", "language services": "http://127.0.0.1:8768/?lang=de" };

for (const [site, url] of Object.entries(SITES)) {
  test.describe(`snow on the ${site} site`, () => {
    test("falls at Christmas, lets clicks through and can be switched off", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.clock.setFixedTime(new Date("2028-12-24T12:00:00"));
      await page.goto(url);
      const button = page.locator(".snow-toggle");
      await expect(button).toHaveAccessibleName(/Schneefall|Снігопад/);
      await expect(button).toHaveAttribute("aria-pressed", "true");
      expect(await page.locator(".snowflake").count()).toBeGreaterThan(10);
      const garland = page.locator(".christmas-garland");
      await expect(garland).toBeVisible();
      expect(await garland.evaluate((element) => getComputedStyle(element).pointerEvents)).toBe("none");
      expect(await page.locator(".snow").evaluate((snow) => getComputedStyle(snow).pointerEvents)).toBe("none");
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await button.click();
      await expect(page.locator(".snowflake")).toHaveCount(0);
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
    });

    test("does not start by itself with reduced motion", async ({ page }) => {
      await page.clock.setFixedTime(new Date("2028-12-24T12:00:00"));
      await page.goto(url);
      await expect(page.locator(".snow-toggle")).toHaveAttribute("aria-pressed", "false");
      await expect(page.locator(".snowflake")).toHaveCount(0);
    });

    test("stays away outside the season", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.clock.setFixedTime(new Date("2028-01-07T12:00:00"));
      await page.goto(url);
      // The portfolio fetches its snow only some time after the page.
      await page.waitForTimeout(2500);
      await expect(page.locator(".snow, .christmas-garland, .snow-toggle:visible")).toHaveCount(0);
    });
  });
}

const HEADERS = { "/": ".site-header", "/projekte": ".site-header", "/projekte/online-shop": ".site-header", "/kontakt": ".site-header",
  "/shop/": ".project-home-nav--shop", "/deutschlive/": ".app-shell__header" };
for (const [path, header] of Object.entries(HEADERS)) {
  test(`the header stays in front of the decoration on ${path}`, async ({ page }) => {
    await page.clock.setFixedTime(new Date("2028-12-24T12:00:00"));
    await page.goto(path);
    await expect(page.locator(".christmas-garland")).toBeVisible();
    await page.evaluate(() => scrollTo({ top: 160, behavior: "instant" }));
    // Normally the garland ignores the pointer; here it has to show what lies on top.
    await addTestStyle(page, ".christmas-garland { pointer-events: auto !important; }");
    expect(await page.evaluate((selector) => Boolean(document.elementFromPoint(innerWidth / 2, 30)?.closest(selector)), header)).toBe(true);
  });
}

test("in Botanic the button stays clear of the menu at the bottom of the phone", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.setFixedTime(new Date("2028-12-24T12:00:00"));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/botanic/wetter/");
  const button = await page.locator(".snow-toggle").boundingBox();
  const menu = await page.locator(".navigation").boundingBox();
  expect(button && menu && button.y + button.height <= menu.y).toBe(true);
});

test("in Botanic the garland leaves the first heading readable", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2028-12-24T12:00:00"));
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/botanic/wetter/");
    const garland = page.locator(".christmas-garland");
    await expect(garland).toBeVisible();
    const bottom = await garland.evaluate((element) => element.getBoundingClientRect().bottom);
    const heading = await page.locator("main h1, main h2").first().evaluate((element) => element.getBoundingClientRect().top);
    expect(heading).toBeGreaterThanOrEqual(bottom - 6);
  }
});
