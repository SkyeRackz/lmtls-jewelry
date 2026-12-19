import { test, expect } from '@playwright/test';

test('first-person handoff and photo consent without leaving the boutique', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Already acquainted/ }).click();
  await expect(page.getByRole('heading', { name: 'What are you looking for specifically?' })).toBeVisible();
  await page.waitForTimeout(6500);
  await page.getByRole('button', { name: 'Collections', exact: true }).click();
  await page.getByRole('button', { name: 'Inspect The Auréole' }).click();
  await page.getByRole('button', { name: 'Try on with your consultant' }).click();
  await page.getByRole('button', { name: 'Accept ring', exact: true }).click({ timeout: 20000 });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Take hand photo / choose photo' }).click();
  await expect(page.getByRole('button', { name: 'Open camera', exact: true })).toBeDisabled();
  await page.getByRole('checkbox').check();
  await expect(page.getByRole('button', { name: 'Open camera', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Close capture', exact: true }).click();
  await page.getByRole('button', { name: 'End try-on & discard photo' }).click();
  await expect(page.getByRole('region', { name: 'First-person try-on' })).toHaveCount(0);
});
