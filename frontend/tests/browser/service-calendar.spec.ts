import { test, expect } from "@playwright/test";
import { blockExternalRequests } from "./helpers/network.ts";

// The calendar stands on the language services site, served by its own preview server.
test.use({ baseURL: "http://127.0.0.1:8768" });

test.beforeEach(async ({ context, baseURL, page }) => {
  await blockExternalRequests(context, baseURL);
  await page.clock.setFixedTime(new Date("2028-01-31T12:00:00+01:00"));
  await page.route("**/api/calendar-availability/**", route => {
    const month = new URL(route.request().url()).searchParams.get("month");
    const [year, number] = month.split("-").map(Number);
    const days: Record<string, [string, string | null][]> = {};
    for (let day = 1; day <= new Date(year, number, 0).getDate(); day++) {
      const weekday = new Date(year, number - 1, day).getDay();
      days[`${month}-${String(day).padStart(2, "0")}`] = [0, 6].includes(weekday) ? []
        : weekday === 4 ? [["12:40", null]] : weekday === 2 ? [["09:00", "11:00"], ["14:15", null]] : [["09:00", null]];
    }
    return route.fulfill({ json: { month, days } });
  });
});

test("calendar is visible, handles month boundaries and sends nothing while browsing", async ({ page }, testInfo) => {
  const requests: string[] = [];
  page.on("request", request => {
    if (/\/api\/events|\/termin\//.test(request.url()) || request.method() !== "GET") requests.push(request.url());
  });
  await page.goto("/?lang=de");
  const calendar = page.locator("service-calendar");
  await expect(calendar).toHaveAttribute("data-ready", "true");
  await expect(page.getByRole("heading", { name: "Terminkalender", exact: true })).toBeVisible();
  await page.locator(".hero-actions").getByRole("link", { name: /^Termin anfragen/ }).click();
  await expect(page).toHaveURL(/#terminkalender$/);
  // On phones the navigation is folded into the menu button.
  const menu = page.getByRole("button", { name: "Menü", exact: true });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("link", { name: "Termine", exact: true }).click();
  await expect(page).toHaveURL(/#terminkalender$/);
  await expect(calendar.locator(".month-label")).toHaveText("Januar 2028");
  // Days that are over are greyed out like weekends and cannot be requested.
  await expect(calendar.locator('[data-date="2028-01-28"]')).toHaveClass(/\bclosed\b/);
  await expect(calendar.locator('[data-date="2028-01-31"]')).toHaveClass(/\bfree\b/);
  await calendar.locator('[data-date="2028-01-28"]').click();
  await expect(calendar.locator(".availability")).toHaveText("Nicht verfügbar");
  await expect(calendar.getByRole("button", { name: "Diesen Tag anfragen" })).toHaveCount(0);
  await calendar.getByRole("button", { name: "Nächster Monat" }).click();
  await expect(calendar.locator('[data-date="2028-02-29"]')).toBeVisible();
  await calendar.locator('[data-date="2028-02-03"]').click();
  // The server provides only availability; the browser never receives individual appointments.
  await expect(calendar.locator(".availability")).toHaveText("Frei ab 12:40 Uhr");
  await expect(calendar.locator(".events, .time, .hint")).toHaveCount(0);
  // The fixed hints below the day ("Telefonisch und online …") are no appointment data.
  const agendaText = await calendar.locator(".agenda").evaluate(agenda =>
    [...agenda.children].filter(child => !child.classList.contains("hints")).map(child => child.textContent).join(" "));
  expect(agendaText).not.toMatch(/08:00|09:00|10:40|11:40|Dolmetschen|Telefon|Videokonferenz/);
  await calendar.locator('[data-date="2028-02-03"]').press("ArrowRight");
  await expect(calendar.locator('[data-date="2028-02-04"]')).toBeFocused();
  await expect(calendar.locator(".availability")).toHaveText("Frei ab 09:00 Uhr");
  await calendar.locator('[data-date="2028-02-05"]').click();
  await expect(calendar.locator(".availability")).toHaveText("Nicht verfügbar");
  await calendar.locator('[data-date="2028-02-01"]').click();
  await expect(calendar.locator(".availability")).toHaveText("Frei 09:00–11:00 und ab 14:15 Uhr");
  await calendar.getByRole("button", { name: "Heute", exact: true }).click();
  await calendar.getByRole("button", { name: "Vorheriger Monat" }).click();
  await expect(calendar.locator(".month-label")).toHaveText("Dezember 2027");
  await calendar.getByRole("button", { name: "Nächster Monat" }).click();
  await expect(calendar.locator(".month-label")).toHaveText("Januar 2028");
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await calendar.screenshot({ path: testInfo.outputPath("calendar.png") });
});

test("a free day can be requested and typed values survive a change of day", async ({ page }) => {
  const sent: any[] = [];
  await page.route("**/api/calendar-request/", async route => {
    sent.push(route.request().postDataJSON());
    await route.fulfill({ status: 201, json: { ok: true } });
  });
  await page.goto("/?lang=de");
  const calendar = page.locator("service-calendar");
  // Today, 31 January, is free from 09:00 but already 12:00: the next half hours remain.
  await expect(calendar.getByRole("button", { name: "Diesen Tag anfragen" })).toBeVisible();
  await calendar.locator('[data-date="2028-01-28"]').click();
  await expect(calendar.getByRole("button", { name: "Diesen Tag anfragen" })).toHaveCount(0);
  await calendar.getByRole("button", { name: "Nächster Monat" }).click();
  await calendar.locator('[data-date="2028-02-05"]').click();
  // Closed and past days offer no request.
  await expect(calendar.getByRole("button", { name: "Diesen Tag anfragen" })).toHaveCount(0);
  await calendar.locator('[data-date="2028-02-03"]').click();
  await calendar.getByRole("button", { name: "Diesen Tag anfragen" }).click();
  const form = calendar.locator("form");
  await expect(form.getByRole("heading")).toHaveText("Terminanfrage für Donnerstag, 3. Februar 2028");
  await expect(form.getByLabel("Wunschzeit ab")).toHaveValue("12:40");
  await form.getByRole("button", { name: "Anfrage senden" }).click();
  await expect(form.getByRole("alert")).toHaveText("Bitte prüfen Sie die markierten Angaben.");
  // The first wrong field in reading order gets the focus: the meeting format, before the name.
  await expect(form.getByLabel("Persönlich")).toBeFocused();
  expect(sent).toEqual([]);
  await form.getByLabel("Name").fill("Erika Beispiel");
  await form.getByLabel("E-Mail-Adresse").fill("erika@example.test");
  await form.getByLabel("Telefonisch").check();
  await form.getByLabel("Worum geht es?").fill("Begleitung zu einem Telefonat mit der Krankenkasse.");
  await calendar.locator('[data-date="2028-02-04"]').click();
  await expect(form.getByRole("heading")).toHaveText("Terminanfrage für Freitag, 4. Februar 2028");
  await expect(form.getByLabel("Name")).toHaveValue("Erika Beispiel");
  await form.getByLabel("Wunschzeit ab").selectOption("10:30");
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Anfrage senden" }).click();
  const status = calendar.getByRole("status");
  await expect(status).toContainText("Wunschtermin: Freitag, 4. Februar 2028, ab 10:30 Uhr.");
  await expect(status.locator(".summary dd")).toHaveText(["Telefonisch", "erika@example.test"]);
  await expect(status.locator(".next-steps li")).toHaveCount(3);
  expect(sent).toEqual([{
    date: "2028-02-04", time: "10:30", format: "phone", name: "Erika Beispiel", email: "erika@example.test", phone: "",
    message: "Begleitung zu einem Telefonat mit der Krankenkasse.", privacy: true, website: "", language: "de",
  }]);
});

test("times before and after an entry are offered, the time around it is not", async ({ page }) => {
  await page.goto("/?lang=de");
  const calendar = page.locator("service-calendar");
  await calendar.getByRole("button", { name: "Nächster Monat" }).click();
  await calendar.locator('[data-date="2028-02-01"]').click();
  await calendar.getByRole("button", { name: "Diesen Tag anfragen" }).click();
  // One hour fits before the free time ends at 11:00.
  await expect(calendar.getByLabel("Wunschzeit ab").locator("option")).toHaveText(
    ["09:00", "09:30", "10:00", "14:15", "14:30", "15:00", "15:30", "16:00"].map(time => `${time} Uhr`));
  // Later that day the morning is over and only the afternoon remains.
  await page.clock.setFixedTime(new Date("2028-02-01T12:00:00+01:00"));
  await page.reload();
  await expect(calendar.locator(".availability")).toHaveText("Frei ab 14:15 Uhr");
  // After the last possible start the day counts as closed, in the browser's time zone too (CI runs in UTC).
  await page.clock.setFixedTime(new Date("2028-02-01T16:40:00+01:00"));
  await page.reload();
  await expect(calendar.locator('[data-date="2028-02-01"]')).toHaveClass(/\bclosed\b/);
});

test("server answers about taken times and too many requests are shown", async ({ page }) => {
  const answers = [{ status: 400, json: { errors: { time: "unavailable" } } }, { status: 429, json: { error: "rate_limited" } }];
  await page.route("**/api/calendar-request/", route => route.fulfill(answers.shift()));
  await page.goto("/?lang=de");
  const calendar = page.locator("service-calendar");
  await calendar.getByRole("button", { name: "Nächster Monat" }).click();
  await calendar.locator('[data-date="2028-02-01"]').click();
  await calendar.getByRole("button", { name: "Diesen Tag anfragen" }).click();
  const form = calendar.locator("form");
  await form.getByLabel("Name").fill("Erika Beispiel");
  await form.getByLabel("E-Mail-Adresse").fill("erika@example.test");
  await form.getByLabel("Online").check();
  await form.getByLabel("Worum geht es?").fill("Begleitung zu einem Videogespräch.");
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Anfrage senden" }).click();
  await expect(form).toContainText("Diese Uhrzeit ist nicht mehr verfügbar.");
  await form.getByRole("button", { name: "Anfrage senden" }).click();
  await expect(form.getByRole("alert")).toHaveText("Zu viele Anfragen in kurzer Zeit. Bitte versuchen Sie es später erneut.");
});

test("calendar and request form are available in Russian", async ({ page }) => {
  await page.goto("/?lang=ru");
  const calendar = page.locator("service-calendar");
  await expect(page.getByRole("heading", { name: "Календарь встреч" })).toBeVisible();
  await calendar.getByRole("button", { name: "Следующий месяц" }).click();
  await calendar.locator('[data-date="2028-02-03"]').click();
  await expect(calendar.locator(".availability")).toHaveText("Свободно с 12:40");
  await calendar.locator('[data-date="2028-02-01"]').click();
  await expect(calendar.locator(".availability")).toHaveText("Свободно 09:00–11:00 и с 14:15");
  await calendar.locator('[data-date="2028-02-03"]').click();
  await calendar.getByRole("button", { name: "Запросить этот день" }).click();
  const form = calendar.locator("form");
  await expect(form.getByRole("heading")).toHaveText("Заявка на встречу: четверг, 3 февраля 2028 г.");
  await expect(form.getByRole("group", { name: "Формат встречи" })).toBeVisible();
  await expect(form.getByRole("link", { name: "Защита данных" })).toHaveAttribute("href", "datenschutz.html?lang=ru");
});

test("calendar fails closed when availability cannot be loaded and retries", async ({ page }) => {
  let fail = true;
  await page.route("**/api/calendar-availability/**", route => {
    if (fail) return route.fulfill({ status: 503, json: { error: "availability_unavailable" } });
    return route.fallback();
  });
  await page.goto("/?lang=de");
  const calendar = page.locator("service-calendar");
  await expect(calendar.locator(".availability")).toHaveText("Verfügbarkeit derzeit nicht abrufbar.");
  await expect(calendar.locator(".day.free")).toHaveCount(0);
  fail = false;
  await calendar.getByRole("button", { name: "Erneut versuchen" }).click();
  await expect(calendar.locator(".availability")).toHaveText("Frei ab 09:00 Uhr");
});

test("a closed today moves the selection to the first free day, also into the next month", async ({ page }) => {
  // Saturday 29 January: the weekend is closed, Monday 31 January is free.
  await page.clock.setFixedTime(new Date("2028-01-29T10:00:00+01:00"));
  await page.goto("/?lang=de");
  const calendar = page.locator("service-calendar");
  await expect(calendar.locator('[data-date="2028-01-31"]')).toHaveAttribute("aria-pressed", "true");
  await expect(calendar.locator(".availability")).toHaveText("Frei ab 09:00 Uhr");
  await expect(calendar.locator(".hints li")).toHaveText(["Telefonisch und online: deutschlandweit", "Persönlich: Helmstedt und Umgebung", "Unverbindlich: Bestätigung per E-Mail"]);
  await expect(calendar.getByRole("link", { name: /^Auf Telegram schreiben/ })).toHaveAttribute("href", "https://t.me/WebundPython");
  // Sunday 30 April: the next free day is Monday 1 May.
  await page.clock.setFixedTime(new Date("2028-04-30T10:00:00+02:00"));
  await page.reload();
  await expect(calendar.locator(".month-label")).toHaveText("Mai 2028");
  await expect(calendar.locator('[data-date="2028-05-01"]')).toHaveAttribute("aria-pressed", "true");
});

test("the request link of a service opens the form with its meeting format", async ({ page }) => {
  await page.goto("/?lang=de");
  const calendar = page.locator("service-calendar");
  await expect(calendar).toHaveAttribute("data-ready", "true");
  await expect(calendar.locator(".day.free").first()).toBeVisible();
  await page.getByRole("link", { name: "Online-Sprachmittlung anfragen" }).click();
  await expect(page).toHaveURL(/#terminkalender$/);
  const form = calendar.locator("form");
  await expect(form.getByLabel("Online")).toBeChecked();
  await page.getByRole("link", { name: "Persönliche Sprachbegleitung anfragen" }).click();
  await expect(form.getByLabel("Persönlich")).toBeChecked();
});
