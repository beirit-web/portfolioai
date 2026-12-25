import { test, expect, type Page } from "@playwright/test";
import { blockExternalRequests } from "./helpers/network.ts";

test.use({ contextOptions: { reducedMotion: "no-preference" } });

test.beforeEach(async ({ context, page, baseURL }) => {
  await blockExternalRequests(context, baseURL);
  page.browserErrors = [];
  page.on("pageerror", error => page.browserErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") page.browserErrors.push(message.text());
  });
});

test.afterEach(async ({ page }) => {
  expect(page.browserErrors).toEqual([]);
});

const firstTrack = (page: Page) => page.locator(".hero-stage__project-track").first();
const trackOffset = (page: Page) => firstTrack(page).evaluate(track => new DOMMatrix(getComputedStyle(track).transform).m42);

test("the hero shows real project screenshots without loading an animation script", async ({ page }) => {
  const scripts: string[] = [];
  page.on("request", request => {
    if (request.resourceType() === "script") scripts.push(request.url());
  });
  await page.goto("/");
  await expect(page.locator(".hero-stage__headline")).toBeVisible();
  const drift = page.locator(".hero-stage__projects");
  // Decoration only: screen readers skip it and it never catches clicks.
  await expect(drift).toHaveAttribute("aria-hidden", "true");
  expect(await drift.evaluate(element => getComputedStyle(element).pointerEvents)).toBe("none");
  const sources = await drift.locator("img").evaluateAll(images => [...new Set(images.map(image => image.getAttribute("src")))]);
  expect(sources.length).toBeGreaterThanOrEqual(5);
  // Die Prüfsumme im Adressende erlaubt dem Browser, das Bild ein Jahr lang zu behalten.
  for (const source of sources) expect(source).toMatch(/^\/static\/images\/portfolio-previews\/[a-z0-9-]+-desktop-400\.webp\?v=[0-9a-f]{12}$/);
  // The screenshots in view load from this server.
  await expect.poll(() => drift.locator(".hero-stage__project-card:visible img").evaluateAll(images =>
    images.filter(image => {
      const box = image.getBoundingClientRect();
      return box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth;
    }).every(image => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0),
  )).toBe(true);
  expect(scripts.filter(url => /three-vendor|WaveGridHero/.test(url))).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("the screenshots drift slowly in a loop", async ({ page }) => {
  await page.goto("/");
  expect(await firstTrack(page).evaluate(track => getComputedStyle(track).animationName)).toBe("hero-project-drift");
  const start = await trackOffset(page);
  await expect.poll(() => trackOffset(page)).not.toBe(start);
});

test("reduced motion keeps the screenshots as a still collage", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".hero-stage__project-card").first()).toBeVisible();
  expect(await firstTrack(page).evaluate(track => getComputedStyle(track).animationName)).toBe("none");
  const start = await trackOffset(page);
  await page.waitForTimeout(600);
  expect(await trackOffset(page)).toBe(start);
});

test("the headline stays above the drifting screenshots", async ({ page }) => {
  await page.goto("/");
  const headline = page.locator(".hero-stage__headline");
  await expect(headline).toBeVisible();
  // The element at the headline's centre is the headline itself, not a card.
  expect(await headline.evaluate(element => {
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return Boolean(hit && element.contains(hit));
  })).toBe(true);
});
