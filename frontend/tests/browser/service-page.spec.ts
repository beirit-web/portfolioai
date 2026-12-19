import { test, expect } from "@playwright/test";
import { blockExternalRequests } from "./helpers/network.ts";

// Page behaviour of the language services site, served by its own preview server.
test.use({ baseURL: "http://127.0.0.1:8768" });

test.beforeEach(async ({ context, baseURL }) => {
  await blockExternalRequests(context, baseURL);
});

const height = (details: import("@playwright/test").Locator) =>
  details.evaluate(element => Math.round(element.getBoundingClientRect().height));

test("questions open and close with a height animation", async ({ page }) => {
  // The browser checks run with reduced motion; this check needs the animation.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/?lang=de");
  const details = page.locator(".faq details").first();
  const summary = details.locator("summary");
  await details.scrollIntoViewIfNeeded();
  const closed = await height(details);
  await summary.click();
  await expect(details).toHaveAttribute("open", "");
  // The answer grows into place instead of appearing at once.
  await expect.poll(() => details.evaluate(element => element.getAnimations().length)).toBeGreaterThan(0);
  await expect.poll(() => details.evaluate(element => element.getAnimations().length)).toBe(0);
  const open = await height(details);
  expect(open).toBeGreaterThan(closed);
  await expect(details.locator("p")).toBeVisible();
  // Closing keeps the answer until the animation ends, then closes the question.
  await summary.press("Enter");
  await expect(details).not.toHaveAttribute("open", "");
  expect(await height(details)).toBe(closed);
});

test("questions open instantly with reduced motion", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, reducedMotion: "reduce" });
  await blockExternalRequests(context, baseURL);
  const page = await context.newPage();
  await page.goto("/?lang=de");
  const details = page.locator(".faq details").first();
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
