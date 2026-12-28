import { test, expect } from '@playwright/test';
import { blockExternalRequests } from './helpers/network.ts';

// HTML-, Skript- und Skriptadressen-Stellen nehmen nur Werte dieser Regel an.
const TRUSTED_TYPES = "require-trusted-types-for 'script'; trusted-types beirit-snow";

test.beforeEach(async ({ page, context, baseURL }) => {
  await blockExternalRequests(context, baseURL);
  await page.addInitScript(() => {
    window.cspViolations = [];
    document.addEventListener('securitypolicyviolation', event => {
      window.cspViolations.push({
        directive: event.effectiveDirective, blocked: event.blockedURI, disposition: event.disposition, sample: event.sample,
      });
    });
  });
});

for (const target of [
  '/', '/kontakt/', '/ueber-mich/', '/projekte/', '/login/', '/register/',
  '/impressum/', '/datenschutz/', '/rechtliches/', '/vertragsgenerator/',
  '/botanic/?tab=plants', '/botanic/wetter/', '/deutschlive/',
]) {
  test(`enforced CSP allows the page scripts: ${target}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const response = await page.goto(target);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-security-policy']).toContain("script-src-attr 'none'");
    expect(response.headers()['content-security-policy-report-only']).toBeUndefined();
    expect(response.headers()['content-security-policy']).toContain(TRUSTED_TYPES);
    expect(response.headers()['content-security-policy']).not.toContain('unsafe-eval');
    await expect(page.locator('main').first()).toBeVisible();
    // The calculator's service worker may keep fetching offline resources;
    // the load event already waits for the page's scripts and module graph.
    await page.waitForLoadState('load');
    expect(await page.evaluate(() => window.cspViolations)).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('CSP and Trusted Types block injected HTML, scripts and event attributes while trusted bootstrap runs', async ({ page }) => {
  const first = await page.goto('/');
  const firstPolicy = first.headers()['content-security-policy'];
  await expect.poll(() => page.evaluate(() => Boolean(window.BEIRIT_HOME_CONFIG))).toBe(true);
  const thrown = await page.evaluate(() => {
    const attempts: Record<string, () => void> = {
      html: () => document.body.insertAdjacentHTML('beforeend', '<b>eingeschleust</b>'),
      scriptText: () => {
        const script = document.createElement('script');
        script.textContent = 'window.untrustedScriptRan = true';
        document.body.append(script);
      },
      scriptURL: () => { document.createElement('script').src = '/static/js/snow.js'; },
      handler: () => {
        const button = document.createElement('button');
        button.setAttribute('onclick', 'window.untrustedHandlerRan = true');
        document.body.append(button);
        button.click();
      },
      ownPolicy: () => window.trustedTypes.createPolicy('eingeschleust', { createHTML: (html: string) => html }),
    };
    return Object.entries(attempts).map(([name, attempt]) => {
      try { attempt(); return `${name}: erlaubt`; } catch (error) { return `${name}: ${error.constructor.name}`; }
    });
  });
  expect(thrown).toEqual(['html', 'scriptText', 'scriptURL', 'handler', 'ownPolicy'].map(name => `${name}: TypeError`));
  // Ein über einen Textknoten gefülltes Skript wirft keinen Fehler, läuft aber nicht.
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.append(document.createTextNode('window.untrustedScriptRan = true'));
    document.body.append(script);
  });
  await expect.poll(() => page.evaluate(() => window.cspViolations.map(v => v.directive).sort()))
    .toEqual([...Array(5).fill('require-trusted-types-for'), 'trusted-types']);
  expect(await page.evaluate(() => Boolean(window.untrustedScriptRan || window.untrustedHandlerRan))).toBe(false);
  const second = await page.reload();
  expect(second.headers()['content-security-policy']).not.toBe(firstPolicy);
  await expect.poll(() => page.evaluate(() => Boolean(window.BEIRIT_HOME_CONFIG))).toBe(true);
});
