import { test, expect, type BrowserContext } from "@playwright/test";
import { blockExternalRequests } from "./helpers/network.ts";

const token = "fictional-lake-list-browser-token";
const offer = (id: number, values = {}) => ({
  id: `lake-${id}`, title: `Fiktive Wohnung ${id}`, city: "Konstanz", zipcode: "78462", source_name: "Beispielportal",
  original_url: `https://housing.example.test/offer/${id}`, listing_kind: "individual_offer", import_method: "somantic", status: "listed",
  rooms: 2.5, living_area: 65, cold_rent: 800, warm_rent: 1000, balcony: true, created_at: "2026-10-21T12:00:00Z", ...values,
});

async function mockApi(context: BrowserContext, lake: object, { after = lake, profiles = [] as object[] } = {}) {
  const refreshes: string[] = [];
  await context.addInitScript(token => localStorage.setItem("token", token), token);
  await context.route("**/wohnungssuche-api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    expect(route.request().headers().authorization).toBe(`Token ${token}`);
    if (path.endsWith("/lake-offers/refresh/")) { refreshes.push(route.request().method()); return route.fulfill({ json: after }); }
    if (path.endsWith("/lake-offers/")) return route.fulfill({ json: lake });
    return route.fulfill({ json: { results: path.endsWith("/search-profiles/") ? profiles : [] } });
  });
  return refreshes;
}
const owner = { owner: true, enabled: true, due: false, complete: true, remaining: 44, monthly_limit: 45, updated_at: "2026-10-21T12:00:00Z" };

test.beforeEach(async ({ context, baseURL }) => {
  await blockExternalRequests(context, baseURL);
});

test("guests and other accounts only see the fictional offers", async ({ page, context }) => {
  const calls: string[] = [];
  await context.route("**/wohnungssuche-api/lake-offers/**", route => { calls.push(route.request().url()); return route.abort(); });
  await page.goto("/wohnungssuche/apartments");
  await expect(page.locator(".listing-card")).toHaveCount(9);
  await expect(page.locator(".lake-status")).toHaveCount(0);
  expect(calls).toEqual([]);
  await context.unroute("**/wohnungssuche-api/lake-offers/**");
  const refreshes = await mockApi(context, { owner: false, results: [] });
  await page.reload();
  await expect(page.locator(".listing-card")).toHaveCount(9);
  await expect(page.locator(".demo-note")).toContainText("Alle Wohnungen sind erfunden");
  await expect(page.locator(".lake-status")).toHaveCount(0);
  expect(refreshes).toEqual([]);
});

test("the owner sees all lake offers at once, best match first", async ({ page, context }) => {
  const refreshes = await mockApi(context, { ...owner, results: [offer(1, { city: "Singen", warm_rent: 2000 }), offer(2, { status: "new" })] },
    { profiles: [{ id: 1, name: "Fiktives Profil", max_warm_rent: 1200, locations: [{ id: 1, name: "Konstanz", radius_km: 15 }] }] });
  await page.goto("/wohnungssuche/");
  await expect(page.locator(".lake-status")).toContainText("2 Wohnungen am Bodensee");
  await expect(page.locator(".lake-status")).toContainText("1 neu");
  await expect(page.locator(".listing-card h2")).toHaveText(["Fiktive Wohnung 2", "Fiktive Wohnung 1"]);
  const card = page.locator(".listing-card").first();
  await expect(card).toContainText("Beispielportal");
  await expect(card).toContainText("Gefunden über Somantic");
  await expect(card.locator("a.listing-link")).toHaveAttribute("href", "https://housing.example.test/offer/2");
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain("Fiktive Wohnung");
  expect(refreshes).toEqual([]);
  await page.getByRole("button", { name: "Jetzt aktualisieren", exact: true }).click();
  await expect.poll(() => refreshes).toEqual(["POST"]);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("an old list is shown first and renewed once by itself", async ({ page, context }) => {
  const refreshes = await mockApi(context, { ...owner, due: true, results: [offer(1)] }, { after: { ...owner, remaining: 43, results: [offer(1), offer(2)] } });
  await page.goto("/wohnungssuche/apartments");
  await expect(page.locator(".listing-card")).toHaveCount(2);
  await expect(page.locator(".lake-status")).toContainText("Noch 43 von 45");
  expect(refreshes).toEqual(["POST"]);
});

test("other offers stay hidden until they are wanted", async ({ page, context }) => {
  await mockApi(context, { ...owner, results: [offer(1, { also_on: [{ source_name: "Zweites Portal", url: "https://housing.example.test/copy" }] }), offer(2, { offer_kind: "WG-Zimmer" })] });
  await page.goto("/wohnungssuche/apartments");
  await expect(page.locator(".listing-card")).toHaveCount(1);
  await expect(page.locator(".listing-card").getByRole("link", { name: /Zweites Portal/ })).toHaveAttribute("href", "https://housing.example.test/copy");
  await expect(page.locator(".lake-status")).toContainText("1 WG-Zimmer, Gesuche und Ferienwohnungen sind ausgeblendet");
  await page.getByRole("button", { name: "Filter", exact: true }).click();
  await page.getByRole("button", { name: "Auch WG, Gesuche, Ferien", exact: true }).click();
  await page.getByRole("button", { name: "Suchen", exact: true }).click();
  await expect(page.locator(".listing-card")).toHaveCount(2);
  await page.reload();
  await expect(page.locator(".listing-card")).toHaveCount(2);
});

test("a long list appears in steps and an empty budget blocks the button", async ({ page, context }) => {
  await mockApi(context, { ...owner, remaining: 0, results: Array.from({ length: 35 }, (_, index) => offer(index + 1)) });
  await page.goto("/wohnungssuche/apartments");
  await expect(page.locator(".listing-card")).toHaveCount(30);
  await page.getByRole("button", { name: "5 weitere anzeigen (noch 5)", exact: true }).click();
  await expect(page.locator(".listing-card")).toHaveCount(35);
  await expect(page.getByRole("button", { name: "Jetzt aktualisieren", exact: true })).toBeDisabled();
});

test("a prepared message leads to the landlord through the original advert", async ({ page, context }) => {
  await mockApi(context, { ...owner, results: [offer(1)] });
  await page.goto("/wohnungssuche/apartments");
  const card = page.locator(".listing-card");
  await card.getByRole("button", { name: "Vermieter anschreiben", exact: true }).click();
  await card.getByLabel("Dein Name").fill("Alex Beispiel");
  await card.getByLabel("Personen").fill("2");
  await expect(card.getByLabel("Nachricht", { exact: true })).toHaveValue(/Fiktive Wohnung 1[\s\S]*mit 2 Personen[\s\S]*Alex Beispiel$/);
  await expect(card.getByRole("link", { name: "Kopieren und Angebot öffnen", exact: true })).toHaveAttribute("href", "https://housing.example.test/offer/1");
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain("Alex Beispiel");
});

test("fictional offers only preview the message", async ({ page }) => {
  await page.goto("/wohnungssuche/");
  const card = page.locator(".listing-card").first();
  await card.getByRole("button", { name: "Vermieter anschreiben", exact: true }).click();
  await expect(card).toContainText("Diese Wohnung ist erfunden");
  await expect(card.getByRole("link", { name: "Kopieren und Angebot öffnen" })).toHaveCount(0);
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("guests keep a saved offer with status and note in this browser", async ({ page }) => {
  await page.goto("/wohnungssuche/");
  const offerCard = page.locator(".listing-card").first();
  const title = await offerCard.locator("h2").innerText();
  await offerCard.getByRole("button", { name: "Merken", exact: true }).click();
  await offerCard.getByRole("button", { name: "In der Merkliste", exact: true }).click();
  await expect(page).toHaveURL(/\/wohnungssuche\/saved$/);
  const card = page.locator(".saved-card");
  await expect(card.locator("h2")).toHaveText(title);
  await card.getByLabel("Status").selectOption("contacted");
  await card.getByLabel("Notiz").fill("Besichtigung am Dienstag");
  await card.getByRole("button", { name: "Notiz speichern", exact: true }).click();
  await page.reload();
  await expect(card.getByLabel("Status")).toHaveValue("contacted");
  await expect(card.getByLabel("Notiz")).toHaveValue("Besichtigung am Dienstag");
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await card.getByRole("button", { name: "Entfernen", exact: true }).click();
  await card.getByRole("button", { name: "Wirklich entfernen", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Noch nichts gemerkt", exact: true })).toBeVisible();
});
