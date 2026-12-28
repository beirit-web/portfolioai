import { test, expect, type Request } from "@playwright/test";
import { blockExternalRequests } from "./helpers/network.ts";
import fs from "node:fs";
import path from "node:path";

const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../../server/assets/portfolio-dist/.vite/manifest.json"), "utf8"));
const fullLocalePaths = ["ru", "uk"].map(language => {
  const entry = manifest[`src/i18n/locales/${language}.json`];
  if (!entry) throw new Error(`Missing full ${language} locale in the portfolio build`);
  return `/static/portfolio-dist/${entry.file}`;
});

test.beforeEach(async ({ context, baseURL }) => {
  await blockExternalRequests(context, baseURL);
});

test("about loads its own entry, starts portrait loading early and avoids project requests", async ({ page }) => {
  const requests: Request[] = [];
  const errors: string[] = [];
  page.on("request", request => requests.push(request));
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/ueber-mich");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Entwickler hinter Beirit Web");
  const portrait = page.locator(".about-photo-card__picture img");
  await expect.poll(() => portrait.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  const source = page.locator(".about-photo-card__picture source");
  const preload = page.locator('head link[rel="preload"][href$="eugen-360.webp"]');
  await expect(preload).toHaveAttribute("imagesrcset", await source.getAttribute("srcset"));
  await expect(preload).toHaveAttribute("imagesizes", await source.getAttribute("sizes"));
  expect(await portrait.evaluate((image: HTMLImageElement) => performance.getEntriesByName(image.currentSrc)[0]?.initiatorType)).toBe("link");
  expect(requests.filter(request => new URL(request.url()).pathname === "/api/projects/")).toEqual([]);
  const scripts = requests.filter(request => request.resourceType() === "script").map(request => request.url());
  expect(scripts.some(url => /\/about-[^/]+\.js$/.test(url))).toBe(true);
  expect(scripts.filter(url => /\/(?:main-|useI18n-|three-vendor|ContactForm-|WaveGridHero-|PortfolioFeatureList-)/.test(url))).toEqual([]);
  expect(errors).toEqual([]);
});

test("about leads on to projects and contact", async ({ page }) => {
  await page.goto("/ueber-mich");
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: "Kontakt aufnehmen", exact: true })).toHaveAttribute("href", "/kontakt");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await main.getByRole("link", { name: "Projekte ansehen", exact: true }).click();
  await expect(page).toHaveURL(/\/projekte$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("about shows three real examples whose links work", async ({ page }) => {
  await page.goto("/ueber-mich");
  const examples = page.locator(".about-examples a");
  await expect(examples).toHaveText(["Vertragsgenerator", "Terminkalender", "DeutschLive"]);
  for (const link of await examples.all()) {
    expect((await page.request.get((await link.getAttribute("href"))!)).status()).toBe(200);
  }
});

test("the technology carousel turns by itself, can be paused and runs on", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/ueber-mich");
  const carousel = page.getByRole("region", { name: "Technologien und Werkzeuge", exact: true });
  const active = carousel.locator(".is-active strong");
  await expect(carousel.getByRole("listitem")).toHaveCount(12);
  await expect(active).toHaveText("Python");
  await carousel.scrollIntoViewIfNeeded();
  await expect(active).not.toHaveText("Python", { timeout: 6000 });
  await carousel.getByRole("button", { name: "Automatischen Wechsel pausieren", exact: true }).click();
  // Leaving the region must not undo an explicit pause.
  await page.mouse.move(0, 0);
  await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
  await expect(carousel).toHaveAttribute("data-rotating", "false");
  const paused = await active.textContent();
  await page.waitForTimeout(3500);
  await expect(active).toHaveText(paused);
  await carousel.getByRole("button", { name: "Automatischen Wechsel fortsetzen", exact: true }).click();
  await page.mouse.move(0, 0);
  await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
  await expect(carousel).toHaveAttribute("data-rotating", "true");
  await expect(active).not.toHaveText(paused, { timeout: 6000 });
});

test("with reduced motion the carousel only moves by hand and runs in a circle", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/ueber-mich");
  const carousel = page.getByRole("region", { name: "Technologien und Werkzeuge", exact: true });
  const active = carousel.locator(".is-active strong");
  await carousel.scrollIntoViewIfNeeded();
  await expect(carousel).toHaveAttribute("data-rotating", "false");
  await expect(carousel.getByRole("button", { name: /Automatischen Wechsel/ })).toHaveCount(0);
  await carousel.getByRole("button", { name: "Vorherige Technologie", exact: true }).click();
  await expect(active).toHaveText("Tailwind CSS");
  await carousel.getByRole("button", { name: "Nächste Technologie", exact: true }).click();
  await expect(active).toHaveText("Python");
  const track = (await carousel.getByRole("list").boundingBox())!;
  const y = track.y + track.height / 2;
  await page.mouse.move(track.x + track.width * 0.7, y);
  await page.mouse.down();
  await page.mouse.move(track.x + track.width * 0.4, y, { steps: 4 });
  await page.mouse.up();
  await expect(active).toHaveText("Django");
});

test("the code stands around the portrait and never behind the text", async ({ page }) => {
  for (const width of [320, 390, 600, 767, 768, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/ueber-mich");
    const overlaps = await page.evaluate(() => {
      const card = document.querySelector(".about-photo-card")!;
      const portrait = document.querySelector(".about-photo-card__picture")!;
      const picture = portrait.getBoundingClientRect();
      const top = picture.top - parseFloat(getComputedStyle(portrait).marginTop);
      const style = getComputedStyle(card, "::before");
      const wide = innerWidth >= 768;
      // The area starts at the gap beside the portrait, on phones at the portrait's row.
      const start = wide ? picture.right - parseFloat(getComputedStyle(card).gridTemplateColumns.split(" ")[1]) + parseFloat(style.left) : 0;
      return [...card.querySelectorAll("h1, p, .about-profile-panel__facts span")].filter(element => {
        const box = element.getBoundingClientRect();
        if (wide) return box.right > start + 1;
        return box.bottom > top + 1 && box.top < top + parseFloat(style.height) - 1;
      }).map(element => element.textContent);
    });
    expect(overlaps, `width ${width}`).toEqual([]);
  }
});

test("about keeps its navigation and returns from another page", async ({ page, isMobile }) => {
  await page.goto("/ueber-mich");
  if (isMobile) {
    await page.locator(".site-nav-toggle").click();
    await page.locator('#site-mobile-navigation a[href="/kompetenzen"]').click();
  } else {
    await page.locator('#site-navigation a[href="/kompetenzen"]').click();
  }
  await expect(page).toHaveURL(/\/kompetenzen$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Entwickler hinter Beirit Web");
});

test("technologies explain themselves in a tooltip", async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/ueber-mich");
  const carousel = page.getByRole("region", { name: "Technologien und Werkzeuge", exact: true });
  const tooltip = carousel.getByRole("tooltip");
  const django = carousel.getByRole("listitem").filter({ hasText: "Django" });
  await carousel.scrollIntoViewIfNeeded();
  await expect(tooltip).toHaveCount(0);
  if (isMobile) await django.tap(); else await django.hover();
  await expect(tooltip).toContainText("Python-Framework für Webanwendungen");
  await expect(django).toHaveAttribute("aria-describedby", "technology-info");
  const box = (await tooltip.locator("p").boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  if (isMobile) {
    // A tap on the neighbour switches the tooltip, a second one closes it.
    const python = carousel.getByRole("listitem").filter({ hasText: "Python" });
    await python.tap();
    await expect(tooltip).toContainText("Python");
    await page.waitForTimeout(400);
    await expect(tooltip).toContainText("Programmiersprache");
    await python.tap();
    await expect(tooltip).toHaveCount(0);
    await python.tap();
    await expect(tooltip).toHaveCount(1);
  }
  await page.keyboard.press("Escape");
  await expect(tooltip).toHaveCount(0);
});

for (const [language, heading] of [["ru-RU", "Разработчик Beirit Web"], ["uk-UA", "Розробник Beirit Web"]]) {
  test(`about keeps its ${language} translation without the full locale bundle`, async ({ browser, baseURL, isMobile }) => {
    const context = await browser.newContext({
      baseURL, locale: language,
      viewport: isMobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
      isMobile, reducedMotion: "reduce",
    });
    try {
      await blockExternalRequests(context, baseURL);
      const page = await context.newPage();
      const scripts: string[] = [];
      page.on("request", request => {
        if (request.resourceType() === "script") scripts.push(new URL(request.url()).pathname);
      });
      await page.goto("/ueber-mich");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
      await expect(page.locator("html")).toHaveAttribute("lang", language.slice(0, 2));
      expect(scripts.filter(script => fullLocalePaths.includes(script))).toEqual([]);
    } finally {
      await context.close();
    }
  });
}
