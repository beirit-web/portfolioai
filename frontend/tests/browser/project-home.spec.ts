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
  ["Online-Shop", "Alle Projekte", ["/shop/", "/shop/warenkorb/"]],
  ["Vertragsgenerator", "Alle Projekte", ["/vertragsgenerator/", "/vertragsgenerator/?template=vehicle"]],
  ["ENBT Botanic", "Alle Projekte", ["/botanic/", "/botanic/wetter/"]],
  ["DeutschLive", "Alle Projekte", ["/deutschlive/", "/deutschlive/recordings-archiv"]],
  ["Wohnungssuche", "Alle Projekte", ["/wohnungssuche/", "/wohnungssuche/#login"]],
  ["Trainer Max", "Все проекты", ["/static/portfolio/trainer-max/index.html"]],
  ["Trainer Max (DE)", "Alle Projekte", ["/static/portfolio/trainer-max/de.html", "/static/portfolio/trainer-max/impressum.html"]],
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
      await expect(page.locator(".project-overview-card")).toHaveCount(6);
    }
  });
}

test("the shop keeps its own start link with the last search", async ({ page }) => {
  for (const route of ["/shop/?category=torte&q=Schoko&sort=priceDesc", "/shop/warenkorb/"]) {
    await page.goto(route);
    await page.getByRole("link", { name: "Zur Startseite des Torten- und Kuchen-Shops", exact: true }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get("category")).toBe("torte");
    await expect(page.locator("#categorySelect")).toHaveValue("torte");
    await expect(page.locator("#productSearch")).toHaveValue("Schoko");
    await expect(page.locator("#sortSelect")).toHaveValue("priceDesc");
    await expect(page.locator(".product-card").first()).toBeVisible();
  }
});
