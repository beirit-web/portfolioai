import { test, expect } from "@playwright/test";
import { blockExternalRequests } from "./helpers/network.ts";

test.beforeEach(async ({ context, page, baseURL }) => {
  await blockExternalRequests(context, baseURL);
  await context.addInitScript(() => localStorage.setItem("deutsch-live-locale", "de"));
  page.errors = [];
  page.on("pageerror", error => page.errors.push(error.message));
});
test.afterEach(async ({ page }) => expect(page.errors).toEqual([]));

for (const [name, label, routes] of [
  ["Vertragsgenerator", "Alle Projekte", ["/vertragsgenerator/", "/vertragsgenerator/?template=vehicle"]],
  ["ENBT Botanic", "Alle Projekte", ["/botanic/", "/botanic/wetter/"]],
  ["DeutschLive", "Alle Projekte", ["/deutschlive/", "/deutschlive/recordings-archiv"]],
] as const) {
  test(`${name} returns to all projects from the app and its subpages`, async ({ page, baseURL }) => {
    for (const route of routes) {
      await page.goto(route);
      // Menus may hold a second copy of the link that is not visible yet.
      const back = page.getByRole("link", { name: label, exact: true }).filter({ visible: true }).first();
      await expect(back).toBeInViewport();
      await expect(back).toHaveAttribute("href", "/projekte");
      expect((await back.boundingBox()).height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
      await back.click();
      await expect(page).toHaveURL(new URL("/projekte", baseURL).href);
      await expect(page.locator(".project-overview-card")).toHaveCount(3);
    }
  });
}

test("addresses of removed projects lead to all projects", async ({ page }) => {
  for (const route of ["/shop/warenkorb/", "/wohnungssuche/#login", "/static/portfolio/trainer-max/de.html", "/projekte/online-shop"]) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/projekte(?:#login)?$/);
    await expect(page.locator(".project-overview-card")).toHaveCount(3);
  }
});
