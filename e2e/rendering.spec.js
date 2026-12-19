import { test, expect } from '@playwright/test';

test('live rendering loads embedded human textures without browser security or shader errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/');
  await expect(page.locator('.boutique-canvas')).toHaveAttribute('data-human-asset', 'loaded', { timeout: 30000 });
  await page.getByRole('button', { name: 'Enter the boutique', exact: true }).click();
  await expect(page.locator('.consultant-card.selected')).toContainText('Elena Rossi');
  expect(errors).toEqual([]);
});
