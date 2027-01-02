import { test, expect } from "@playwright/test";
import { blockExternalRequests } from "./helpers/network.ts";

// Page behaviour of the language services site, served by its own preview server.
test.use({ baseURL: "http://127.0.0.1:8768" });

test.beforeEach(async ({ context, baseURL }) => {
  await blockExternalRequests(context, baseURL);
});

const height = (details: import("@playwright/test").Locator) =>
  details.evaluate(element => Math.round(element.getBoundingClientRect().height));

for (const [name, section, answer] of [["questions", "#fragen", "p"], ["dictionary groups", "#woerterbuch", "dl"]]) {
  test(`${name} open and close with a height animation`, async ({ page }) => {
    // The browser checks run with reduced motion; this check needs the animation.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    // Counts the started animations: a short one can be over before the test looks.
    await page.addInitScript(() => {
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (...args) {
        if (this.matches("details")) this.setAttribute("data-animated", String(Number(this.getAttribute("data-animated")) + 1));
        return animate.apply(this, args);
      };
    });
    await page.goto("/?lang=de");
    const details = page.locator(`${section} details`).first();
    const summary = details.locator("summary");
    await details.scrollIntoViewIfNeeded();
    const closed = await height(details);
    await summary.click();
    await expect(details).toHaveAttribute("open", "");
    // The answer grows into place instead of appearing at once.
    await expect(details).toHaveAttribute("data-animated", "1");
    await expect.poll(() => details.evaluate(element => element.getAnimations().length)).toBe(0);
    const open = await height(details);
    expect(open).toBeGreaterThan(closed);
    await expect(details.locator(answer)).toBeVisible();
    // Closing keeps the answer until the animation ends, then closes the question.
    await summary.press("Enter");
    await expect(details).not.toHaveAttribute("open", "");
    expect(await height(details)).toBe(closed);
  });
}

test("questions open instantly with reduced motion", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, reducedMotion: "reduce" });
  await blockExternalRequests(context, baseURL);
  const page = await context.newPage();
  await page.goto("/?lang=de");
  const details = page.locator("#fragen details").first();
  await details.locator("summary").click();
  await expect(details).toHaveAttribute("open", "");
  expect(await details.evaluate(element => element.getAnimations().length)).toBe(0);
  await context.close();
});

test("the floating button with the pointing hand appears after scrolling and leads back to the top", async ({ page }) => {
  await page.goto("/?lang=de");
  const button = page.getByRole("button", { name: "Nach oben" });
  await expect(button).toBeHidden();
  await page.evaluate(() => scrollTo(0, 2500));
  await expect(button).toBeVisible();
  // At the end of the page the button stays above the footer and leaves its links free.
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => page.evaluate(() =>
    document.querySelector(".to-top").getBoundingClientRect().bottom <= document.querySelector("footer").getBoundingClientRect().top)).toBe(true);
  await button.click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(page.locator(".brand")).toBeFocused();
  await expect(button).toBeHidden();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the navigation folds into the menu button", async ({ page }) => {
    await page.goto("/?lang=de");
    const button = page.getByRole("button", { name: "Menü", exact: true });
    const navigation = page.locator("#hauptmenue");
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(navigation).toBeHidden();
    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(navigation.getByRole("link")).toHaveCount(5);
    await page.keyboard.press("Escape");
    await expect(navigation).toBeHidden();
    await expect(button).toBeFocused();
    await button.click();
    await navigation.getByRole("link", { name: "Fragen", exact: true }).click();
    await expect(navigation).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test("the fixed request button leads to the calendar and leaves there", async ({ page }) => {
    await page.goto("/?lang=de");
    const bar = page.locator(".request-bar");
    await expect(bar).toBeHidden();
    await page.locator("#situationen").scrollIntoViewIfNeeded();
    await expect(bar).toBeVisible();
    await bar.getByRole("link").click();
    await expect(page).toHaveURL(/#terminkalender$/);
    await expect(page.locator("#terminkalender")).toBeInViewport();
    await expect(bar).toBeHidden();
  });

  test("the story about the owner unfolds and folds", async ({ page }) => {
    await page.goto("/?lang=de");
    const toggle = page.locator(".about-toggle");
    const more = page.locator("#motivation-title");
    await expect(more).toBeHidden();
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(more).toBeVisible();
    await toggle.click();
    await expect(more).toBeHidden();
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });

  test("menu and story stay readable", async ({ page }) => {
    await page.goto("/?lang=de");
    await expect(page.locator("#hauptmenue")).toBeVisible();
    await expect(page.locator("#motivation-title")).toBeVisible();
    await expect(page.locator(".menu-button")).toBeHidden();
  });
});

test("visitors can ask by Telegram after the questions", async ({ page }) => {
  await page.goto("/?lang=de");
  await expect(page.locator("#kontakt").getByRole("link", { name: /Telegram/ })).toHaveAttribute("href", "https://t.me/WebundPython");
});
