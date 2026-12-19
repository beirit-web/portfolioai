import { test, expect } from "@playwright/test";
import { blockExternalRequests } from "./helpers/network.ts";

test.beforeEach(async ({ context, baseURL }) => {
  await blockExternalRequests(context, baseURL);
});

test("project overview shows technology logos and opens a project demo", async ({ page }) => {
  await page.goto("/projekte/");
  await expect(page.locator(".project-overview-card")).toHaveCount(6);
  await expect(page.locator(".project-filter-bar, .project-filter-button, .page-hero .eyebrow")).toHaveCount(0);
  await expect(page.getByText("Notenrechner", { exact: true })).toHaveCount(0);
  const card = page.locator(".project-overview-card--trainer-max");
  await expect(card.locator(".technology-tag")).toHaveText(["Python", "HTML", "CSS"]);
  await expect(card.locator(".technology-tag img")).toHaveCount(3);
  await card.scrollIntoViewIfNeeded();
  await expect.poll(() => card.locator(".technology-tag img").evaluateAll((images: HTMLImageElement[]) => images.every(image => image.complete && image.naturalWidth > 0))).toBe(true);
  await card.locator(".project-overview-card__button").click();
  const start = page.locator(".portfolio-project-hero .portfolio-contact-button");
  await expect(start).toHaveText("Projekt starten");
  await expect(start).toHaveAttribute("href", "/static/portfolio/trainer-max/index.html");
  await start.click();
  await expect(page).toHaveURL(/\/static\/portfolio\/trainer-max\/index\.html$/);
});

test("phone carousel buttons follow closely below every card", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Wider screens show several cards on one stage");
  await page.goto("/");
  await page.locator(".portfolio-carousel").scrollIntoViewIfNeeded();
  const count = await page.locator(".portfolio-carousel__slide").count();
  for (let index = 0; index < count; index++) {
    await expect.poll(() => page.evaluate(() => {
      const card = document.querySelector(".portfolio-carousel__slide--level0")!.getBoundingClientRect();
      return document.querySelector(".portfolio-carousel__controls")!.getBoundingClientRect().top - card.bottom;
    })).toBeLessThan(48);
    await page.getByRole("button", { name: "Nächstes Projekt", exact: true }).click();
  }
});

test("carousel footer keeps the action beside the index and loads the card illustrations", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.locator("#kompetenzen").scrollIntoViewIfNeeded();
  await expect(page.locator(".service-card-grid .service-card__svg")).toHaveCount(3);
  await expect(page.locator(".problems-grid .problem-card__svg")).toHaveCount(6);
  await expect.poll(() => page.locator(".service-card__svg, .problem-card__svg").evaluateAll((images: HTMLImageElement[]) => images.every(image => image.complete && image.naturalWidth > 0))).toBe(true);
  const card = page.locator(".portfolio-carousel .portfolio-card.is-active");
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator(".portfolio-card__action")).toHaveText("Projektinformationen");
  // Measure both in one step: the page can still move between two separate calls.
  const [action, index] = await card.evaluate(element =>
    [".portfolio-card__action", ".portfolio-card__index"].map(selector => {
      const { x, y, width, height } = element.querySelector(selector)!.getBoundingClientRect();
      return { x, y, width, height };
    }));
  expect(index.x - action.x - action.width).toBeLessThan(16);
  expect(index.x).toBeGreaterThan(action.x);
  expect(Math.abs(action.y + action.height / 2 - index.y - index.height / 2)).toBeLessThan(2);
  const liveStyle = await card.locator(".portfolio-card__live").evaluate(element => {
    const style = getComputedStyle(element);
    return [style.borderTopWidth, style.borderRadius, style.backgroundColor];
  });
  expect(liveStyle).toEqual(["0px", "0px", "rgba(0, 0, 0, 0)"]);
  await page.screenshot({ path: testInfo.outputPath("carousel.png") });
});

test("technology backgrounds appear only on hover", async ({ page, isMobile }) => {
  test.skip(isMobile, "Hover applies to pointer devices.");
  await page.goto("/projekte/");
  const tag = page.locator(".project-overview-card--online-shop .technology-tag").first();
  await tag.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await expect(tag).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(tag).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
  await tag.hover();
  await expect(tag).toHaveCSS("background-color", "rgb(241, 245, 249)");
  await expect(tag).toHaveCSS("border-top-color", "rgb(219, 227, 235)");
});

test("the hero gives direct access to projects and contact even on a small screen", async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  const projects = page.getByRole("link", { name: "Projekte ansehen", exact: true });
  const contact = page.getByRole("link", { name: "Kontakt aufnehmen", exact: true });
  await expect(projects).toBeInViewport({ ratio: 1 });
  await expect(contact).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".hero-stage__tagline")).toContainText("Ich bin Eugen.");
  await projects.click();
  await expect(page).toHaveURL(/\/projekte$/);
  await expect(page.locator(".project-overview-card")).toHaveCount(6);
  if (isMobile) await page.locator(".site-nav-toggle").click();
  const navigation = page.locator(isMobile ? "#site-mobile-navigation" : "#site-navigation");
  await expect(navigation.getByRole("link", { name: "Projekte", exact: true })).toHaveAttribute("href", "/projekte");
  await expect(navigation.getByRole("link", { name: "Projekte", exact: true })).toHaveAttribute("aria-current", "page");
});

test("project reports show current implementation, a decision and real loaded screenshots", async ({ page }) => {
  for (const slug of ["sprachdienstleistungen", "online-shop", "vertragsgenerator", "wohnungssuche-bodensee", "enbt-botanic", "trainer-max"]) {
    await page.goto(`/projekte/${slug}`);
    await expect(page.locator(".portfolio-project-decision")).toContainText("Technische Entscheidung");
    await expect(page.locator(".portfolio-project-decision p")).not.toBeEmpty();
    {
      const hero = page.locator(".portfolio-project-hero");
      const copy = await hero.locator(".portfolio-project-hero__copy").boundingBox();
      const image = await hero.locator("figure").boundingBox();
      const details = await page.locator(".portfolio-project-page .portfolio-card__details-grid").boundingBox();
      // The cover stands beside the intro from tablets up and below it on phones.
      if (page.viewportSize().width >= 768) {
        expect(image.x).toBeGreaterThanOrEqual(copy.x + copy.width);
      } else {
        expect(image.y).toBeGreaterThanOrEqual(copy.y + copy.height);
      }
      expect(details.y).toBeGreaterThanOrEqual(image.y + image.height);
      for (const article of await page.locator(".portfolio-card__details-grid > article").all()) {
        await expect(article.locator("p").first()).not.toBeEmpty();
      }
      const actions = hero.locator(".portfolio-project-hero__actions");
      await expect(actions).toHaveCSS("display", "flex");
      // Exactly the first action is filled.
      await expect(actions.locator("> a").first()).toHaveCSS("color", "rgb(255, 255, 255)");
      const buttons = await Promise.all((await actions.locator("> a").all()).map(action => action.boundingBox()));
      // The row starts at the left edge of the text and wraps inside the copy column.
      expect(Math.abs(buttons[0].x - copy.x)).toBeLessThan(2);
      for (const button of buttons) {
        expect(button.height).toBeGreaterThanOrEqual(44);
        expect(button.x + button.width).toBeLessThanOrEqual(copy.x + copy.width + 1);
        // From tablets up buttons follow their label; on phones they fill the row.
        if (page.viewportSize().width >= 640) expect(button.width).toBeLessThan(Math.max(260, copy.width / 2));
      }
      await expect(hero.locator("h1")).toHaveCSS("text-align", "left");
      await expect(page.locator("#projektdetails")).toHaveCSS("background-color", "rgb(241, 245, 244)");
    }
    const gallery = page.locator(".portfolio-project-gallery");
    await gallery.scrollIntoViewIfNeeded();
    await expect(gallery.locator("img")).toHaveCount(2);
    await expect.poll(() => gallery.locator("img").evaluateAll((images: HTMLImageElement[]) => images.every(image => image.complete && image.naturalWidth > 0))).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
    if (slug === "vertragsgenerator") {
      await expect(page.locator(".portfolio-card__implementation")).toContainText("Django");
      await expect(page.locator("main")).not.toContainText("Ohne Backend nutzbar");
    }
    if (slug === "sprachdienstleistungen") {
      await expect(page.locator(".portfolio-card__status")).toHaveText("Portfolio-Fallstudie");
    }
  }
});
