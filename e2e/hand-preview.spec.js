import { test, expect } from '@playwright/test';

test('photo references create a rotatable hand preview and can be discarded', async ({ page }) => {
  test.setTimeout(150000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // Isolate this workflow from the multi-gigabyte original CAD downloads.
  await page.route('**/*-verified.glb*', route => route.abort());
  await page.goto('/');
  await page.getByRole('button', { name: 'Meet Azure', exact: true }).click();
  await page.getByLabel('Load approved scan').setInputFiles('private-character-work/rp_carla_rigged_001.glb');
  await expect(page.locator('.boutique-canvas')).toHaveAttribute('data-human-asset', 'loaded', { timeout: 60000 });
  await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
  await page.getByRole('button', { name: 'Explore the collections', exact: true }).click();
  await page.getByRole('button', { name: 'Inspect The Auréole', exact: true }).click();
  await page.getByRole('button', { name: 'Try on with my photo', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Two photos of your hand' })).toBeVisible();
  await page.getByRole('checkbox').check();
  // Synthetic fixture tests the flow without collecting a person's hand photo.
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 400; c.height = 500;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#bd896c'; ctx.fillRect(0,0,400,500);
    return c.toDataURL().split(',')[1];
  });
  await page.locator('input[type=file][accept*=image]').setInputFiles({ name: 'test-hand.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(page.getByText('Photo 2 of 2: palm of the same hand.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue with 2 photos' })).toHaveCount(0);
  await page.locator('input[type=file][accept*=image]').setInputFiles({ name: 'test-palm.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(page.getByRole('button', { name: 'Add optional side photo', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Continue with 2 photos', exact: true }).click();
  const canvas = page.getByRole('region', { name: 'Hand shape calibration' }).locator('canvas');
  const box = await canvas.boundingBox();
  for (const [x,y] of [[0.5,0.85],[0.5,0.15],[0.27,0.45],[0.73,0.45]]) await canvas.click({ position: { x:box.width*x, y:box.height*y } });
  await page.getByRole('button', { name: 'Create similar hand preview', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Rotate your 3D hand' })).toBeVisible();
  await page.getByLabel('Turn hand', { exact: true }).fill('1.2');
  await page.getByLabel('Finger', { exact: true }).selectOption('index');
  await page.getByLabel('Hand', { exact: true }).selectOption('left');
  await page.getByLabel('Compare another ring').selectOption('eternelle');
  await expect(page.getByLabel('Compare another ring')).toHaveValue('eternelle');
  const pad = await page.getByRole('group', { name: 'Drag hand or pinch to zoom' }).boundingBox();
  await page.mouse.move(pad.x+pad.width/2,pad.y+pad.height/2);
  await page.mouse.down(); await page.mouse.move(pad.x+pad.width/2+30,pad.y+pad.height/2+15); await page.mouse.up();
  const download = page.waitForEvent('download');
  await page.getByRole('button', {name:'Save try-on screenshot',exact:true}).click();
  expect((await download).suggestedFilename()).toBe('LMTLS-try-on-preview.png');
  await page.getByRole('button', { name: 'Finish & discard photo data', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Rotate your 3D hand' })).toHaveCount(0);
  expect(errors).toEqual([]);
});
