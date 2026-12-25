/**
 * Capture the public demos against the disposable browser-check server.
 *
 * Start scripts/run_browser_checks.py first, with PORTFOLIO_PREVIEW_DATA=1 and HTTP_PROXY and HTTPS_PROXY
 * pointed at http://127.0.0.1:9 and NO_PROXY=127.0.0.1,localhost to keep remote
 * APIs offline. Then run: frontend/node_modules/.bin/tsx scripts/capture_portfolio_previews.ts
 * Optional project slugs capture only those projects; --device=mobile or
 * --device=desktop restricts capture to one viewport.
 * Requires the installed frontend Playwright browser and server Pillow.
 */
import { chromium, type Page } from "../frontend/node_modules/@playwright/test";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { previewPlant } from "./preview_plants.ts";

const repository = path.resolve(__dirname, "..");
const origin = new URL(process.env.PORTFOLIO_PREVIEW_BASE_URL || "http://127.0.0.1:8765").origin;
if (!["127.0.0.1", "localhost", "[::1]"].includes(new URL(origin).hostname)) {
  throw new Error("Portfolio previews require a local disposable server.");
}
const outputDirectory = path.join(repository, "server/assets/images/portfolio-previews");
const python = path.join(repository, "server/.venv/bin/python");
const projects = [
  { slug: "online-shop", route: "/shop/" },
  { slug: "vertragsgenerator", route: "/vertragsgenerator/?template=rent" },
  { slug: "enbt-botanic", route: "/login/?next=/botanic/%3Ftab%3Dplants" },
  { slug: "wohnungssuche-bodensee", route: "/wohnungssuche/" },
  { slug: "sprachdienstleistungen", route: "/deutschlive/" },
  { slug: "trainer-max", route: "/static/portfolio/trainer-max/index.html" },
];
const viewports: Record<string, { width: number; height: number }> = {
  desktop: { width: 1440, height: 1000 },
  mobile: { width: 390, height: 844 },
};
const captureArguments = process.argv.slice(2);
const deviceArgument = captureArguments.find(argument => argument.startsWith("--device="));
const requestedDevice = deviceArgument?.slice("--device=".length);
if (deviceArgument && !viewports[requestedDevice]) {
  throw new Error(`Unknown capture device: ${requestedDevice}`);
}
const requested = new Set(captureArguments.filter(argument => argument !== deviceArgument));
for (const slug of requested) {
  if (!projects.some(project => project.slug === slug)) throw new Error(`Unknown portfolio project: ${slug}`);
}
const selectedProjects = requested.size ? projects.filter(project => requested.has(project.slug)) : projects;
const selectedViewports = Object.entries(viewports).filter(([device]) => !requestedDevice || device === requestedDevice);

async function prepareDemo(page: Page, slug: string) {
  if (slug === "online-shop" && page.viewportSize().width < 768) {
    // Show a real product below the sticky quick navigation.
    await page.locator(".product-card").first().evaluate(element => {
      const navigation = document.querySelector(".project-home-nav--shop").getBoundingClientRect().height;
      scrollTo(0, scrollY + element.getBoundingClientRect().top - navigation - 12);
    });
  }
  if (slug === "enbt-botanic") {
    // The sample account exists only in the disposable database.
    await page.locator('input[name="email"], input[name="username"]').first().fill("garten-vorschau@example.test");
    await page.locator('input[name="password"]').fill("Example-only-Garden-42!");
    await page.locator('main button[type="submit"], form button[type="submit"]').first().click();
    await page.locator(".owned-list").waitFor();
    // Loading the page again drops the one-time sign-in message.
    await page.reload({ waitUntil: "networkidle" });
  }
  if (slug === "vertragsgenerator") {
    // Fill the empty draft with the editor's own fictional example.
    await page.locator("#startWithSample").click();
    await page.locator("#contractPreview", { hasText: "Musterstadt" }).waitFor({ state: "attached" });
  }
  if (slug === "wohnungssuche-bodensee" && page.viewportSize().width < 768) {
    await page.getByRole("button", { name: /Menü öffnen/ }).click();
    await page.locator('nav[aria-label="Hauptnavigation"]').getByRole("button", { name: "Angebote", exact: true }).click();
    await page.locator(".listing-card").first().waitFor();
    // Show a whole offer with its match score below the fixed menu bar.
    await page.locator(".listing-card").first().evaluate(element => {
      scrollTo(0, scrollY + element.getBoundingClientRect().top - 64);
    });
  }
  if (slug === "trainer-max") {
    // The page's Python (local PyScript and MicroPython) loads near the form.
    await page.locator("#form").scrollIntoViewIfNeeded();
    await page.locator("#status", { hasText: "Всё готово. Заполни форму." }).waitFor();
    if (page.viewportSize().width < 768) {
      // Build a real message from fictional sample answers.
      await page.locator("#f-name").fill("Андрей");
      await page.locator("#f-type").selectOption("Бокс");
      await page.locator("#f-goal").fill("Хочу научиться боксировать");
      await page.locator("#btn-make").click();
      await page.locator("#out", { hasText: "Андрей" }).waitFor();
      // End the view with the finished message, the fields that built it above.
      await page.locator("#out").evaluate(element => {
        scrollTo(0, scrollY + element.getBoundingClientRect().bottom - innerHeight + 16);
      });
    } else {
      await page.evaluate(() => scrollTo(0, 0));
    }
  }
  if (slug === "sprachdienstleistungen" && page.viewportSize().width < 768) {
    await page.locator(".dl-hero__copy a").first().click();
    await page.locator(".dialog-card").first().waitFor();
    await page.locator(".scene-learning-primary").scrollIntoViewIfNeeded();
  }
}

async function loadedAssets(page: Page) {
  await page.locator("img").evaluateAll((images: HTMLImageElement[]) => {
    for (const image of images) image.loading = "eager";
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [...document.images].every(image => image.complete));
  const brokenLocalImages = await page.locator("img").evaluateAll((images: HTMLImageElement[]) => images
    .filter(image => image.currentSrc && new URL(image.currentSrc).origin === location.origin && !image.naturalWidth)
    .map(image => image.currentSrc));
  if (brokenLocalImages.length) throw new Error(`Local images did not load: ${brokenLocalImages.join(", ")}`);
}

async function frameCapture(page: Page, slug: string, device: string) {
  if (slug !== "online-shop" || device !== "mobile") return;
  // End after the first complete product, before the next card starts. Resizing
  // the real viewport keeps navigation and content intact in the screenshot.
  const height = await page.locator(".product-card").first().evaluate(element => {
    const card = element.getBoundingClientRect();
    const next = document.querySelectorAll(".product-card")[1]?.getBoundingClientRect();
    const spacing = next ? Math.min(12, Math.max(0, (next.top - card.bottom) / 2)) : 12;
    return Math.ceil(card.bottom + spacing);
  });
  await page.setViewportSize({ width: page.viewportSize().width, height });
  await prepareDemo(page, slug);
}

async function main() {
  fs.mkdirSync(outputDirectory, { recursive: true });
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "beirit-portfolio-previews-"));
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    for (const project of selectedProjects) {
      for (const [device, viewport] of selectedViewports) {
        const context = await browser.newContext({
          viewport, locale: "de-DE", reducedMotion: "reduce", colorScheme: "light",
          isMobile: device === "mobile", hasTouch: device === "mobile", deviceScaleFactor: 1,
          serviceWorkers: "block",
        });
        try {
          const externalRequests = new Set();
          await context.route(/^https?:\/\//, route => {
            const url = new URL(route.request().url());
            const plant = url.origin === origin && url.pathname.match(/^\/preview-plants\/(\w+)\.svg$/);
            if (plant) return route.fulfill({ contentType: "image/svg+xml", body: previewPlant(plant[1]) });
            if (url.origin === origin) return route.continue();
            externalRequests.add(url.origin);
            return route.abort();
          });
          if (project.slug === "sprachdienstleistungen") {
            await context.addInitScript(() => localStorage.setItem("deutsch-live-locale", "de"));
          }
          const page = await context.newPage();
          page.setDefaultTimeout(20000);
          const response = await page.goto(`${origin}${project.route}`, { waitUntil: "networkidle" });
          if (!response?.ok()) throw new Error(`${project.route} returned ${response?.status()}`);
          await prepareDemo(page, project.slug);
          await loadedAssets(page);
          await frameCapture(page, project.slug, device);
          const png = path.join(temporary, `${project.slug}-${device}.png`);
          const webp = path.join(outputDirectory, `${project.slug}-${device}.webp`);
          await page.screenshot({ path: png, fullPage: false, animations: "disabled" });
          execFileSync(python, ["-c", "from PIL import Image; import sys; Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2], 'WEBP', quality=88, method=6)", png, webp]);
          // Regenerate responsive candidates with each source capture.
          execFileSync(python, [path.join(repository, "scripts/build_responsive_image_variants.py"), webp,
            "--widths", ...(device === "desktop" ? [480, 640, 768, 960] : [256, 320]).map(String)]);
          // Die abgedunkelten Bilder hinter der Startseiten-Überschrift brauchen weniger Qualität.
          if (device === "desktop") execFileSync(python, [path.join(repository, "scripts/build_responsive_image_variants.py"), webp,
            "--widths", "400", "--quality", "70"]);
          console.log(JSON.stringify({ project: project.slug, device, viewport: page.viewportSize(), path: path.relative(repository, webp),
            route: new URL(page.url()).pathname, blockedExternalOrigins: [...externalRequests] }));
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    if (browser) await browser.close();
    fs.rmSync(temporary, { recursive: true, force: true });
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
