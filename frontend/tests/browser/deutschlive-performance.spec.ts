import { test, expect } from "@playwright/test";
import { blockExternalRequests } from "./helpers/network.ts";

test("DeutschLive keeps the initial learning entry within its script and style budgets", async ({ page, context, baseURL }) => {
  await blockExternalRequests(context, baseURL);
  await context.addInitScript(() => localStorage.setItem("deutsch-live-locale", "de"));
  await page.goto("/deutschlive/");
  await expect(page.getByRole("heading", { level: 1, name: "Deutsch sprechen. Im Alltag ankommen." })).toBeVisible();
  await page.waitForLoadState("networkidle");

  const bytes = await page.evaluate(() => {
    const resources = performance.getEntriesByType("resource");
    const total = (extension: string) => resources
      .filter(entry => new URL(entry.name).pathname.endsWith(extension))
      .reduce((sum, entry) => sum + entry.decodedBodySize, 0);
    return { scripts: total(".js"), styles: total(".css") };
  });
  // Entpackte Bytes begrenzen auch die Arbeit des Browsers beim Einlesen, wenn komprimiert ausgeliefert wird.
  // Vor der Optimierung brauchte der Einstieg etwa 301 KB JS und 194 KB CSS. Seit DeutschLive mit React
  // statt Preact läuft (24.12.2026), sind es etwa 295 KB JS; die Grenze verhindert, dass es mehr wird.
  expect(bytes.scripts).toBeGreaterThan(0);
  expect(bytes.scripts).toBeLessThan(320 * 1024);
  expect(bytes.styles).toBeGreaterThan(0);
  expect(bytes.styles).toBeLessThan(140 * 1024);

  await page.getByRole("link", { name: "Bäckerei-Szene ausprobieren", exact: true }).first().click();
  await expect(page.locator(".scene-learning-shell")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByRole("heading", { name: "Dialoge verstehen, Aussprache üben und Sätze festigen", exact: true })).toBeVisible();
});
