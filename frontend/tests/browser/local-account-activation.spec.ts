import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { blockExternalRequests } from "./helpers/network.ts";

test.setTimeout(90000);

const password = "Fictional-local-browser-42!";

test.beforeEach(async ({ context, page, baseURL }) => {
  await blockExternalRequests(context, baseURL);
  await context.addInitScript(() => localStorage.setItem("deutsch-live-locale", "de"));
  page.errors = [];
  page.on("pageerror", error => page.errors.push(error.message));
});
test.afterEach(async ({ page }) => expect(page.errors).toEqual([]));

async function activate(page: Page, context: BrowserContext, email: string) {
  await expect(page).toHaveURL(/\/login\/\?/);
  await expect(page.locator("#id_username")).toBeDisabled();
  await expect(page.locator("#id_password")).toBeDisabled();
  const mailbox = await context.newPage();
  await mailbox.goto("/examplemail");
  await expect(mailbox.getByText(email, { exact: true })).toBeVisible();
  const code = (await mailbox.locator("#local-activation-code").textContent()).trim();
  expect(code).toMatch(/^\d{6}$/);
  const form = page.getByRole("form", { name: "Konto aktivieren", exact: true });
  await form.getByLabel("Aktivierungscode", { exact: true }).fill(code === "000000" ? "000001" : "000000");
  await form.getByRole("button", { name: "Konto aktivieren", exact: true }).click();
  await expect(form.getByRole("alert")).toContainText("Aktivierungscode ist ungültig");
  await expect(page.locator("#id_password")).toBeDisabled();
  await form.getByLabel("Aktivierungscode", { exact: true }).fill(code);
  await form.getByRole("button", { name: "Konto aktivieren", exact: true }).click();
  await expect(page.locator("#id_password")).toBeEnabled();
  await expect(page.locator("#id_username")).toHaveValue(email);
  await expect(page.getByRole("form", { name: "Konto aktivieren", exact: true })).toHaveCount(0);
  await mailbox.reload();
  await expect(mailbox.locator("#local-activation-code")).toHaveCount(0);
  await mailbox.close();
}

async function login(page: Page) {
  await page.locator("#id_password").fill(password);
  await page.getByRole("form", { name: "Anmelden", exact: true }).getByRole("button", { name: "Anmelden", exact: true }).click();
}

test("registration, activation, login, password recovery and password-confirmed deletion work end to end", async ({ page, context }, testInfo) => {
  const email = `local-native-${testInfo.project.name}@example.test`;
  await page.goto("/register/?next=/profil/");
  await page.getByLabel("E-Mail", { exact: true }).fill(email);
  await page.getByLabel("Passwort", { exact: true }).fill(password);
  await page.getByLabel("Passwort wiederholen", { exact: true }).fill(password);
  await page.locator("#id_privacy_consent").check();
  await page.locator('main form button[type="submit"]').click();
  await activate(page, context, email);
  await login(page);
  await expect(page).toHaveURL(/\/profil\/$/);
  await page.getByRole("textbox", { name: /^Vorname:?$/ }).fill("Mustername");
  await page.getByRole("button", { name: "Speichern", exact: true }).click();
  await expect(page.getByRole("textbox", { name: /^Vorname:?$/ })).toHaveValue("Mustername");
  await page.goto("/logout/");
  await page.locator("main").getByRole("button", { name: "Abmelden", exact: true }).click();
  await page.goto("/login/?next=/profil/");
  await expect(page.locator("#id_password")).toBeEnabled();
  await page.locator("#id_username").fill(email);
  await login(page);
  await expect(page).toHaveURL(/\/profil\/$/);
  await expect(page.getByRole("textbox", { name: /^Vorname:?$/ })).toHaveValue("Mustername");
  await page.goto("/logout/");
  await page.locator("main").getByRole("button", { name: "Abmelden", exact: true }).click();
  await page.goto("/password-reset/");
  await page.locator("#id_email").fill(email);
  await page.locator('main form button[type="submit"]').click();
  await page.getByRole("button", { name: "Token verwenden und Passwort setzen", exact: true }).click();
  const newPassword = "Fictional-new-browser-password-73!";
  await page.locator("#id_new_password1").fill(newPassword);
  await page.locator("#id_new_password2").fill(newPassword);
  await page.getByRole("button", { name: "Speichern", exact: true }).click();
  await page.goto("/login/?next=/profil/");
  await page.locator("#id_username").fill(email);
  await login(page);
  await expect(page).toHaveURL(/\/login\//);
  await page.locator("#id_password").fill(newPassword);
  await page.getByRole("form", { name: "Anmelden", exact: true }).getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page).toHaveURL(/\/profil\/$/);
  await page.goto("/account/delete/");
  await page.getByLabel("Aktuelles Passwort", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Konto endgültig löschen", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Das aktuelle Passwort ist nicht korrekt.");
  await page.getByLabel("Aktuelles Passwort", { exact: true }).fill(newPassword);
  // A session check that already sees the deleted account must not replace the
  // navigation to the home page with one to the login page.
  let deleting = false;
  let refused = 0;
  await page.route("**/api/session/**", async route => {
    if (!deleting) return route.continue();
    refused += 1;
    await route.fulfill({ status: 401, json: { authenticated: false, reason: "session_revoked", loginUrl: "/login/" } });
  });
  await page.route("**/account/delete/", async route => {
    deleting = true;
    await new Promise(resolve => setTimeout(resolve, 800));
    await route.continue();
  });
  await page.evaluate(() => addEventListener("submit", () => {
    // Repeat it: the page skips a check while the one from loading is still running.
    setInterval(() => dispatchEvent(new Event("focus")), 100);
  }));
  await page.getByRole("button", { name: "Konto endgültig löschen", exact: true }).click();
  await expect.poll(() => refused).toBeGreaterThan(0);
  // Wait for the home page itself; "/account/delete/" also ends with a slash.
  await expect(page).toHaveURL("/");
  await page.unrouteAll();
  await page.goto("/login/?next=/profil/");
  await page.locator("#id_username").fill(email);
  await page.locator("#id_password").fill(newPassword);
  await page.getByRole("form", { name: "Anmelden", exact: true }).getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page).toHaveURL(/\/login\//);
});

test("housing registration uses the local code and opens a dashboard with persistent search profiles", async ({ page, context, isMobile }, testInfo) => {
  const email = `local-housing-${testInfo.project.name}@example.test`;
  await page.goto("/wohnungssuche/register");
  await page.getByLabel("Nutzername", { exact: true }).fill(`local-housing-${testInfo.project.name}`);
  await page.getByLabel("E-Mail-Adresse", { exact: true }).fill(email);
  await page.getByLabel("Passwort", { exact: true }).fill(password);
  await page.getByLabel("Passwort wiederholen", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Konto erstellen", exact: true }).click();
  await activate(page, context, email);
  await login(page);
  await expect(page).toHaveURL(/\/wohnungssuche\/dashboard$/);
  await expect(page.getByText("Deine Suchprofile und deine Merkliste sind in deinem Konto gespeichert.")).toBeVisible();
  if (isMobile) await page.getByRole("button", { name: "Navigation-Menü öffnen", exact: true }).click();
  await page.locator(".sidebar").getByRole("button", { name: "Suchprofile", exact: true }).click();
  await page.getByRole("button", { name: "Neues Profil", exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill("Fiktives lokales Suchprofil");
  await page.getByRole("button", { name: "Speichern", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Fiktives lokales Suchprofil", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Fiktives lokales Suchprofil", exact: true })).toBeVisible();
});

test("DeutschLive registration returns to its signed-in account after local activation", async ({ page, context }, testInfo) => {
  const email = `local-learning-${testInfo.project.name}@example.test`;
  const username = `local-learning-${testInfo.project.name}`;
  await page.goto("/deutschlive/account");
  await page.getByRole("button", { name: "Registrieren", exact: true }).click();
  await page.getByLabel("Benutzername", { exact: true }).fill(username);
  await page.getByLabel("E-Mail", { exact: true }).fill(email);
  await page.getByLabel("Passwort", { exact: true }).fill(password);
  await page.getByLabel("Passwort wiederholen", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Account erstellen", exact: true }).click();
  await activate(page, context, email);
  await login(page);
  await expect(page).toHaveURL(/\/deutschlive\/account\?emailConfirmed=1$/);
  await expect(page.getByRole("heading", { name: new RegExp(`^(?:Hallo,|Здравствуйте,) ${username}$`) })).toBeVisible();
});

test('two accounts can activate at the same time in the local database', async ({ browser, baseURL }, testInfo) => {
  const contexts: BrowserContext[] = [];
  try {
    const accounts = await Promise.all([1, 2].map(async index => {
      const context = await browser.newContext({ baseURL });
      contexts.push(context);
      const email = `parallel-activation-${testInfo.project.name}-${index}@example.test`;
      const registration = await context.request.get('/register/');
      const csrf = (await registration.text()).match(/name="csrfmiddlewaretoken" value="([^"]+)"/)[1];
      const registered = await context.request.post('/register/', { maxRedirects: 0, form: {
        csrfmiddlewaretoken: csrf, email, password1: 'Fictional-concurrent-account-42!',
        password2: 'Fictional-concurrent-account-42!', privacy_consent: 'on',
      } });
      expect(registered.status()).toBe(302);
      const mailbox = await context.request.get('/examplemail');
      const html = await mailbox.text();
      return { context, email, code: html.match(/id="local-activation-code"[^>]*>([0-9]{6})</)[1],
        csrf: html.match(/name="csrfmiddlewaretoken" value="([^"]+)"/)[1] };
    }));
    const activations = await Promise.all(accounts.map(({ context, email, code, csrf }) =>
      context.request.post('/login/', { maxRedirects: 0, form: {
        csrfmiddlewaretoken: csrf, action: 'activate_local', username: email, activation_code: code,
      } })
    ));
    expect(activations.map(response => response.status())).toEqual([302, 302]);
    for (const account of accounts) {
      const login = await account.context.request.post('/login/', { maxRedirects: 0, form: {
        csrfmiddlewaretoken: account.csrf, username: account.email, password: 'Fictional-concurrent-account-42!',
      } });
      expect(login.status()).toBe(302);
      expect(login.headers().location).toBe('/profil/');
    }
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
});
