import { test, expect } from '@playwright/test';

test('desktop boutique, consultant selection, product inspection, cart and guided dialogue', async ({ page }) => {
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Extraordinary pieces/ })).toBeVisible();
  await page.getByRole('button', { name: 'Enter the boutique', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: /Amira Haddad she\/her/ }).click();
  await page.getByRole('button', { name: /Room to discover/ }).click();
  await page.getByRole('button', { name: 'Step inside', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Make yourself at home.' })).toBeVisible();
  await page.getByRole('button', { name: 'Collections', exact: true }).click();
  await page.getByRole('button', { name: 'Inspect The Auréole' }).click();
  await page.getByRole('button', { name: 'Add to your selection' }).click();
  await expect(page.getByRole('status')).toContainText('added');
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await page.getByRole('button', { name: /Shopping bag, 1 items/ }).click();
  await expect(page.getByRole('dialog')).toContainText('$6,800');
  await page.getByRole('button', { name: 'Check payment availability' }).click();
  await expect(page.getByRole('status')).toContainText('No order');
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await page.getByRole('button', { name: 'Call consultant', exact: true }).click();
  await page.getByRole('button', { name: 'Engagement jewelry' }).click();
  await expect(page.getByRole('dialog')).toContainText('illustrative pieces');
  await expect(page.getByRole('dialog').getByRole('button', { name: 'The Auréole' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('mobile collections and consent-based bespoke submission', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto('/');
  await page.getByRole('button', { name: 'Open collections' }).click();
  await expect(page.getByRole('heading', { name: 'Objects of affection.' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.getByRole('button', { name: 'Create your own' }).click();
  await page.getByLabel('Your name', { exact: true }).fill('Boutique Test');
  await page.getByLabel('Email address').fill('boutique@example.com');
  await page.getByLabel('The piece you’re imagining').fill('An elegant gold ring with architectural details and a personal inscription.');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Submit your design brief' }).click();
  await expect(page.getByRole('heading', { name: 'Your idea has a beginning.' })).toBeVisible();
  await page.getByRole('button', { name: 'View your request' }).click();
  await expect(page.getByRole('dialog')).toContainText('BRIEF RECEIVED');
});
