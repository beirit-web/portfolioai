import { test, expect } from '@playwright/test';

test('a new draft starts empty, stays calm until touched and offers the example', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/vertragsgenerator/?template=webdesign');
  await expect(page.locator('body')).toHaveClass(/is-enhanced/);
  await expect(page.locator('.app-identity h1')).toHaveText('Vertragsstudio');
  await expect(page.locator('#startChoice')).toBeVisible();
  await expect(page.locator('#auftraggeber')).toHaveValue('');
  await expect(page.locator('#auftraggeber')).toHaveAttribute('aria-invalid', 'false');
  await expect(page.locator('#auftraggeber-error')).toHaveText('');

  // Leaving an empty required field shows its hint; the other one stays quiet.
  await page.locator('#auftraggeber').focus();
  await page.locator('#auftragnehmer').focus();
  await expect(page.locator('#auftraggeber-error')).toHaveText('Pflichtfeld');
  await expect(page.locator('#auftragnehmer')).toHaveAttribute('aria-invalid', 'false');

  await page.locator('#startWithSample').click();
  await expect(page.locator('#startChoice')).toBeHidden();
  await expect(page.locator('#auftraggeber')).toHaveValue(/Bäckerei Beispiel GmbH/);
  const paper = page.locator('#contractPreview');
  await expect(paper.locator('.document-party h4')).toHaveText(['Auftraggeber', 'Auftragnehmer']);
  await expect(paper.locator('.signature-label')).toHaveText(['Auftraggeber', 'Auftragnehmer']);
  await expect(paper).toContainText('2.400,00 €');
  await expect(paper).not.toContainText('Unterschrift Auftraggeber');
  expect(errors).toEqual([]);
});

test('phones read the document at full text size and can switch back to the A4 page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/vertragsgenerator/?template=rent');
  await page.locator('#startWithSample').click();
  await page.locator('#documentTab').click();
  const paper = page.locator('#contractPreview');
  await expect(page.locator('#zoomSelect')).toHaveValue('read');
  await expect(paper).toHaveClass(/is-reading/);
  await expect(paper).toHaveCSS('transform', 'none');
  expect(await paper.evaluate(node => parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThanOrEqual(14);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await page.locator('#zoomSelect').selectOption('fit');
  await expect(paper).not.toHaveClass(/is-reading/);
  await expect.poll(() => paper.evaluate(node => node.getBoundingClientRect().width)).toBeLessThan(390);
});

test('the editor has one way back to the overview and one link to all projects', async ({ page }) => {
  await page.goto('/vertragsgenerator/?template=vehicle');
  await expect(page.getByRole('link', { name: 'Zur Übersicht', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /Zur Startseite/ })).toHaveCount(0);
  const project = page.getByRole('navigation', { name: 'Projekt', exact: true }).getByRole('link');
  await expect(project).toHaveCount(1);
  await expect(project).toHaveAttribute('href', '/projekte');
});

test('the assistant says up front when the AI is switched off', async ({ page }) => {
  await page.goto('/vertragsgenerator/#assistant');
  const note = page.locator('#aiOfflineNote');
  await expect(note).toBeVisible();
  await expect(note).toContainText('Die KI ist in dieser Demo ausgeschaltet.');
  const noteBox = await note.boundingBox();
  const promptBox = await page.locator('#aiPrompt').boundingBox();
  expect(noteBox.y).toBeLessThan(promptBox.y);
  await note.getByRole('link', { name: /Zu den Vorlagen/ }).click();
  await expect(page.locator('#templates')).toBeVisible();
  await expect(page.locator('.template-card--webdesign')).toBeVisible();
});

test('the web design order asks for VAT as a fixed choice', async ({ page }) => {
  await page.goto('/vertragsgenerator/?template=webdesign');
  await page.locator('#stepList [data-group="payment"] button').click();
  const vat = page.locator('#ust');
  await expect(vat.locator('option')).toHaveText(['Bitte wählen', 'zzgl. 19 %', 'inkl. 19 %', 'keine (Kleinunternehmer nach § 19 UStG)']);
  await vat.selectOption('inkl. 19 %');
  await expect(page.locator('#contractPreview')).toContainText('inkl. 19 %');
  await expect.poll(() => page.evaluate(() =>
    JSON.parse(localStorage.getItem('beirit-contract-generator:webdesign') || '{}').ust)).toBe('inkl. 19 %');
});

test('all local data of the studio can be removed at once', async ({ page }) => {
  await page.goto('/vertragsgenerator/?template=rent');
  await page.locator('#vermieter').fill('Fiktive Vermieterin');
  await page.locator('#saveSnapshotButton').click();
  await page.locator('#snapshotName').fill('Fiktiver Entwurf');
  await page.locator('#snapshotForm button[type="submit"]').click();
  await expect(page.locator('#snapshotDialog')).not.toBeVisible();
  await page.evaluate(() => localStorage.setItem('other-site-setting', 'bleibt'));

  // Cancelling keeps everything.
  page.once('dialog', dialog => dialog.dismiss());
  await page.locator('details.data-notice summary').click();
  await page.locator('.data-notice [data-clear-local-data]').click();
  await expect(page.locator('#vermieter')).toHaveValue('Fiktive Vermieterin');

  page.once('dialog', dialog => dialog.accept());
  await page.locator('.data-notice [data-clear-local-data]').click();
  await expect(page.locator('#vermieter')).toHaveValue('');
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.filter(key => key.startsWith('beirit-contract-generator:'))).toEqual([]);
  expect(keys).toContain('other-site-setting');
});
