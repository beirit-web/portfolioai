import { test, expect, type Page } from "@playwright/test";
import { blockExternalRequests } from "./helpers/network.ts";
import { gate } from "./helpers/async.ts";
import de from "../../../apps/deutsch-live/src/i18n/de.json";
import ru from "../../../apps/deutsch-live/src/i18n/ru.json";

const dictionaries = {
  de,
  ru,
};

test.beforeEach(async ({ page, context, baseURL }) => {
  await blockExternalRequests(context, baseURL);
  page.errors = [];
  page.on("pageerror", error => page.errors.push(error.message));
  await page.route("**/deutschlive/api/auth/me/", route => route.fulfill({ json: { user: null } }));
  await page.route("**/deutschlive/api/auth/csrf/", route => route.fulfill({ json: {} }));
  await page.route("**/api/session/activity/", route => route.fulfill({ json: { ok: true } }));
});

test.afterEach(async ({ page }) => expect(page.errors).toEqual([]));

async function locale(page: Page, language = "de") {
  await page.addInitScript(value => localStorage.setItem("deutsch-live-locale", value), language);
}

test("writing tasks expose one active selection and keyboard changes the prompt", async ({ page }) => {
  const copy = dictionaries.de;
  await locale(page);
  await page.goto("/deutschlive/writing");
  const tasks = page.getByRole("group", { name: copy.writing.title, exact: true });
  const first = tasks.getByRole("button").first();
  const second = tasks.getByRole("button").nth(1);
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await second.focus();
  await second.press("Space");
  await expect(second).toHaveAttribute("aria-pressed", "true");
  await expect(first).toHaveAttribute("aria-pressed", "false");
  await expect(tasks.getByRole("button", { pressed: true })).toHaveCount(1);
  const prompt = await second.locator("span").last().textContent();
  const form = page.getByRole("form", { name: copy.writing.subtitle, exact: true });
  await expect(form.getByText(prompt, { exact: true })).toBeVisible();
  await expect(second).toHaveAttribute("lang", "de");
  await form.getByRole("button", { name: "Ich hätte gern ...", exact: true }).click();
  await expect(form.getByLabel(copy.writing.inputLabel, { exact: true })).toHaveValue("Ich hätte gern ...");
  await expect(page.locator("#writing-status")).toBeEmpty();
});

for (const saved of [true, false]) {
  test(`writing announces loading and focuses its correction when saving is ${saved ? "enabled" : "disabled"}`, async ({ page }) => {
    const copy = dictionaries.de;
    await locale(page);
    await page.route("**/deutschlive/api/auth/me/", route => route.fulfill({ json: { user: {
      id: 42, username: "writing-example", email: "writing@example.test", isStaff: false, roles: ["learner"],
      settings: { emailVerified: true, interfaceLanguage: "de", saveProgress: saved },
    } } }));
    const started = gate(), release = gate();
    let requests = 0;
    await page.route("**/deutschlive/api/writing/exercises/", async route => {
      if (route.request().method() === "GET") return route.fulfill({ json: { exercises: [] } });
      requests++;
      const payload = route.request().postDataJSON();
      expect(payload.text).toBe("Ich hätte gern zwei Brötchen, bitte.");
      started.release();
      await release.ready;
      await route.fulfill({ status: saved ? 201 : 200, json: { saved, exercise: {
        id: saved ? 1 : null, topicId: "baeckerei", topicLabel: "Bäckerei", prompt: payload.prompt,
        userText: payload.text, correction: "Структура понятная.", explanation: "Проверьте порядок слов.",
        status: "corrected", createdAt: "2026-10-24T10:00:00Z",
      } } });
    });
    try {
      await page.goto("/deutschlive/writing");
      const form = page.getByRole("form", { name: copy.writing.subtitle, exact: true });
      await expect(page.locator("#writing-status")).toBeEmpty();
      await form.getByLabel(copy.writing.inputLabel, { exact: true }).fill("Ich hätte gern zwei Brötchen, bitte.");
      await form.getByRole("button", { name: copy.common.send, exact: true }).click();
      await started.ready;
      await expect(page.getByRole("status").filter({ hasText: copy.writing.typing })).toBeVisible();
      await expect(form.getByRole("button", { name: copy.writing.saving, exact: true })).toBeDisabled();
      release.release();
      const result = page.getByRole("region", { name: copy.writing.correction, exact: true });
      await expect(result.getByRole("heading", { name: copy.writing.correction, exact: true })).toBeFocused();
      await expect(result.getByText("Структура понятная.", { exact: true })).toHaveAttribute("lang", "ru");
      await expect(page.locator("#writing-status")).toHaveText(saved ? `${copy.common.finished} · ${copy.writing.correction}` : copy.writing.notSaved);
      await expect(form.getByLabel(copy.writing.inputLabel, { exact: true })).toBeEmpty();
      expect(requests).toBe(1);
      await expect(page.locator(".writing-history-item")).toHaveCount(saved ? 1 : 0);
    } finally { release.release(); }
  });
}

for (const language of ["de", "ru"] as const) {
  test(`manual and legal pages mark their German and Russian passages in ${language}`, async ({ page }) => {
    const copy = dictionaries[language];
    await locale(page, language);
    await page.goto("/deutschlive/manual");
    const article = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Der", exact: true }) });
    await expect(article).toHaveAttribute("lang", "de");
    await expect(page.getByText("🥨 Guten Morgen! Was darf es sein?", { exact: true })).toHaveAttribute("lang", "de");
    await expect(page.getByText(`🪆 ${copy.manual.dialogLine1Ru}`, { exact: true })).toHaveAttribute("lang", language);

    for (const path of ["impressum", "datenschutz", "nutzungsbedingungen", "kontakt"]) {
      await page.goto(`/deutschlive/${path}`);
      await expect(page.locator(".legal-page")).toHaveAttribute("lang", "de");
      if (path !== "impressum") await expect(page.getByText("Живой немецкий через реальные ситуации", { exact: true })).toHaveAttribute("lang", "ru");
      if (path === "datenschutz") {
        await expect(page.getByRole("heading", { name: copy.recordingsLegal.privacyTitle, exact: true }).locator("..")).toHaveAttribute("lang", language);
      }
    }
    await expect(page.getByText("Eugen", { exact: true })).toBeVisible();
    await expect(page.locator(".legal-page")).not.toContainText("E-Mail:");
  });
}
