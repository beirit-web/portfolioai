import { test, expect } from '@playwright/test';
import { blockExternalRequests } from './helpers/network.ts';

test.beforeEach(async ({ page, context, baseURL }) => {
  await blockExternalRequests(context, baseURL);
  await page.addInitScript(() => {
    window.cspViolations = [];
    document.addEventListener('securitypolicyviolation', event => {
      window.cspViolations.push({ directive: event.effectiveDirective, blocked: event.blockedURI });
    });
  });
});

for (const target of [
  '/', '/kontakt/', '/ueber-mich/', '/projekte/', '/login/', '/register/',
  '/impressum/', '/datenschutz/', '/rechtliches/', '/vertragsgenerator/',
  '/botanic/?tab=plants', '/botanic/wetter/', '/shop/', '/vokabelbox/',
  '/deutschlive/', '/wohnungssuche/',
  '/static/portfolio/trainer-max/impressum.html', '/static/portfolio/trainer-max/datenschutz.html',
]) {
  test(`enforced CSP allows the page scripts: ${target}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const response = await page.goto(target);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-security-policy']).toContain("script-src-attr 'none'");
    expect(response.headers()['content-security-policy-report-only']).toBeUndefined();
    await expect(page.locator('main').first()).toBeVisible();
    // The calculator's service worker may keep fetching offline resources;
    // the load event already waits for the page's scripts and module graph.
    await page.waitForLoadState('load');
    expect(await page.evaluate(() => window.cspViolations)).toEqual([]);
    expect(errors).toEqual([]);
  });
}

// Each language page runs the same Python with its own texts.
for (const [file, ready, message] of [
  ['index.html', 'Всё готово. Заполни форму.', 'Меня зовут Андрей.'],
  ['uk.html', 'Усе готово. Заповни форму.', 'Мене звати Андрей.'],
  ['de.html', 'Alles bereit. Füll das Formular aus.', 'Ich heiße Андрей.'],
  ['en.html', 'All set. Fill in the form.', 'My name is Андрей.'],
]) {
  test(`the Python demo ${file} runs under its own relaxed policy without reaching other servers`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const response = await page.goto(`/static/portfolio/trainer-max/${file}`);
    const policy = response.headers()['content-security-policy'];
    // PyScript compiles WebAssembly and builds functions from text; scripts still come only from this server.
    expect(policy).toMatch(/script-src 'self' [^;]*'wasm-unsafe-eval' 'unsafe-eval'/);
    expect(policy).toContain("script-src-attr 'none'");
    // Python stays unloaded until the visitor comes near the form.
    await page.waitForLoadState('load');
    await expect(page.locator('script[src="vendor/pyscript/core.js"]')).toHaveCount(0);
    await page.locator('#form').scrollIntoViewIfNeeded();
    await expect(page.locator('#status')).toHaveText(ready, { timeout: 30000 });
    await page.locator('#f-name').fill('Андрей');
    await page.locator('#btn-make').click();
    await expect(page.locator('#out')).toContainText(message);
    await expect(page.locator('.lang a[aria-current="page"]')).toHaveAttribute('href', file);
    expect(await page.evaluate(() => window.cspViolations)).toEqual([]);
    expect(errors).toEqual([]);
    // Every other page keeps the strict policy.
    const strict = await page.request.get('/vertragsgenerator/');
    expect(strict.headers()['content-security-policy']).not.toContain('unsafe-eval');
  });
}

test('CSP blocks injected scripts and event attributes while trusted bootstrap runs', async ({ page }) => {
  const first = await page.goto('/');
  const firstPolicy = first.headers()['content-security-policy'];
  await expect.poll(() => page.evaluate(() => Boolean(window.BEIRIT_HOME_CONFIG))).toBe(true);
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'window.untrustedScriptRan = true';
    document.body.append(script);
    const button = document.createElement('button');
    button.setAttribute('onclick', 'window.untrustedHandlerRan = true');
    document.body.append(button);
    button.click();
    button.remove();
  });
  await expect.poll(() => page.evaluate(() => window.cspViolations.map(v => v.directive).sort()))
    .toEqual(['script-src-attr', 'script-src-elem']);
  expect(await page.evaluate(() => Boolean(window.untrustedScriptRan || window.untrustedHandlerRan))).toBe(false);
  const second = await page.reload();
  expect(second.headers()['content-security-policy']).not.toBe(firstPolicy);
  await expect.poll(() => page.evaluate(() => Boolean(window.BEIRIT_HOME_CONFIG))).toBe(true);
});
