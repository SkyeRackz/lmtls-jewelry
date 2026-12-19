import { test, expect } from '@playwright/test';

test('private scanned associates load without upload and conversation can be interrupted', async ({ page }) => {
  test.setTimeout(120000);
  const errors = [], uploads = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', request => { if (request.method() === 'POST' && /character|upload/.test(request.url())) uploads.push(request.url()); });
  await page.goto('/');
  await page.getByRole('button', { name: /Already acquainted/ }).click();
  for (const id of ['eric', 'carla']) {
    await page.getByLabel('Load local scanned associate').setInputFiles(`private-character-work/rp_${id}_rigged_001.glb`);
    await expect(page.locator('.boutique-canvas')).toHaveAttribute('data-human-asset', 'loaded', { timeout: 45000 });
    await expect(page.locator('.boutique-canvas')).toHaveAttribute('data-character-source', 'local-scan');
  }
  await page.getByRole('button', { name: 'Call consultant', exact: true }).click();
  await page.getByRole('button', { name: 'Stop speaking', exact: true }).click();
  await page.getByRole('button', { name: 'Give me space', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(uploads).toEqual([]);
  expect(errors).toEqual([]);
});
