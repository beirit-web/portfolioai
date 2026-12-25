import { test, expect, type Page } from "@playwright/test";
import { blockExternalRequests } from "./helpers/network.ts";

test.beforeEach(async ({ page, context, baseURL }) => {
  await blockExternalRequests(context, baseURL);
  page.errors = [];
  page.on("pageerror", error => page.errors.push(error.message));
  await page.route("**/deutschlive/api/auth/me/", route => route.fulfill({ json: { user: null } }));
  await page.route("**/deutschlive/api/auth/csrf/", route => route.fulfill({ json: {} }));
  await page.route("**/api/session/activity/", route => route.fulfill({ json: { ok: true } }));
});

test.afterEach(async ({ page }) => expect(page.errors).toEqual([]));

async function open(page: Page, language: string) {
  await page.addInitScript(value => localStorage.setItem("deutsch-live-locale", value), language);
  await page.goto("/deutschlive/words");
  return page.locator(".word-box");
}

test("words can be filtered, searched, saved and kept in this browser", async ({ page }) => {
  const box = await open(page, "de");
  await expect(page.getByRole("heading", { name: "Meine Wörter", level: 2 })).toBeVisible();
  await expect(page).toHaveTitle("Deutsche Wörter für Amt, Arzt und Wohnung | DeutschLive");
  const themes = box.getByRole("group", { name: "Thema" });
  await themes.getByRole("button", { name: "Arzt & Gesundheit" }).click();
  await expect(themes.getByRole("button", { name: "Arzt & Gesundheit" })).toHaveAttribute("aria-pressed", "true");
  await expect(box.getByRole("status").first()).toHaveText("12 Wörter");
  await box.getByLabel("Wort suchen").fill("rezept");
  const card = box.locator(".word-card");
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("das Rezept");
  await expect(card).toContainText("Mit dem Rezept gehen Sie in die Apotheke.");
  await card.getByRole("button", { name: "Merken" }).click();
  await expect(card.getByRole("button", { name: "Merken" })).toHaveAttribute("aria-pressed", "true");
  await box.getByLabel("Wort suchen").fill("kein solches wort");
  await expect(box.getByText("Keine Wörter gefunden.")).toBeVisible();

  await page.reload();
  await themes.getByRole("button", { name: "Gemerkt (1)" }).click();
  await expect(box.locator(".word-card")).toHaveCount(1);
  await expect(box.locator(".word-card")).toContainText("das Rezept");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("practice asks for the article and counts answers", async ({ page }) => {
  const box = await open(page, "de");
  await box.getByRole("button", { name: "Üben" }).click();
  await box.getByRole("group", { name: "Übung" }).getByRole("button", { name: "Artikel" }).click();
  await expect(box.getByText("Welcher Artikel passt?")).toBeVisible();
  const options = box.locator(".word-box__option");
  await expect(options).toHaveText(["der", "die", "das"]);
  await options.first().click();
  await expect(options.first()).toBeDisabled();
  await expect(box.locator(".word-box__feedback")).toHaveText(/^(Richtig!|Leider falsch\. Richtig ist: (der|die|das) .+)$/);
  await expect(box.getByText(/^[01] von 1 richtig$/)).toBeVisible();
  await expect(box.getByRole("button", { name: "Nächstes Wort" })).toBeFocused();
  await box.getByRole("button", { name: "Nächstes Wort" }).click();
  await expect(options.first()).toBeEnabled();
});

test("the word page speaks Russian and Ukrainian", async ({ page }) => {
  let box = await open(page, "ru");
  await expect(page.getByRole("heading", { name: "Мои слова", level: 2 })).toBeVisible();
  await expect(box.getByRole("status").first()).toHaveText("66 слов");
  await box.getByRole("button", { name: "Жильё" }).click();
  await expect(box.locator(".word-card").first()).toContainText("квартира");
  await page.context().clearCookies();
  box = await open(page, "uk");
  await expect(page.getByRole("heading", { name: "Мої слова", level: 2 })).toBeVisible();
  await expect(box.getByRole("status").first()).toHaveText("66 слів");
});
