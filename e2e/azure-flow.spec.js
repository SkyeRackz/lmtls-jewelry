import { test, expect } from '@playwright/test';

test('Azure restores locally, greets only inside, answers design questions and accepts dismissal', async ({ page }) => {
  test.setTimeout(150000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    window.spokenForTest = [];
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
      getVoices: () => [{ name: 'Test voice', lang: 'en-CA', voiceURI: 'test' }],
      speak: utterance => window.spokenForTest.push(utterance.text),
      cancel() {}, addEventListener() {}, removeEventListener() {},
    } });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Meet Azure', exact: true }).click();
  await page.getByLabel('Load approved scan').setInputFiles('private-character-work/rp_carla_rigged_001.glb');
  await expect(page.locator('.boutique-canvas')).toHaveAttribute('data-human-asset', 'loaded', { timeout: 45000 });
  await page.waitForTimeout(2000);
  await page.reload();
  await expect(page.locator('.boutique-canvas')).toHaveAttribute('data-human-asset', 'loaded', { timeout: 45000 });
  expect(await page.evaluate(() => window.spokenForTest)).toEqual([]);
  await page.getByRole('button', { name: 'Enter the boutique', exact: true }).click();
  await page.getByRole('button', { name: 'Enter with Azure', exact: true }).click();
  await page.getByRole('button', { name: 'Floor map', exact: true }).click();
  await page.getByRole('button', { name: 'Return to entrance', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.spokenForTest.some(t => t.includes('I’m Azure'))), { timeout: 20000 }).toBeTruthy();
  await page.getByRole('button', { name: 'Call consultant', exact: true }).click();
  await page.getByRole('textbox', { name: 'Your message', exact: true }).fill('Can I try Queen 2 kt?');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('owner quote', { timeout: 30000 });
  await page.getByRole('textbox', { name: 'Your message', exact: true }).fill('give me space');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(page.locator('.consultant-chip')).toContainText('Nearby when you need me');
  expect(errors).toEqual([]);
});
