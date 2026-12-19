import { test, expect } from '@playwright/test';

async function enter(page, quiet = true) {
  // Service tests use deterministic audio events; real synthesis is verified separately.
  await page.route('**/api/speech/capability', route => route.fulfill({ json: { aligned: false } }));
  await page.addInitScript(() => {
    window.azureSpeech = [];
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    let active;
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
      getVoices: () => [{ name: 'Samantha', lang: 'en-US', voiceURI: 'samantha' }, { name: 'Monica', lang: 'es-ES', voiceURI: 'monica' }, { name: 'Thomas', lang: 'fr-FR', voiceURI: 'thomas' }],
      speak(utterance) { active = utterance; window.azureSpeech.push({ text: utterance.text, voice: utterance.voice.name }); utterance.onstart?.(); setTimeout(() => { if (active === utterance) { active = null; utterance.onend?.(); } }, 100); },
      cancel() { active = null; }, addEventListener() {}, removeEventListener() {},
    } });
  });
  await page.goto('/');
  await expect(page.locator('.boutique-canvas')).toHaveAttribute('data-human-asset', 'loaded', { timeout: 30000 });
  await page.getByRole('button', { name: 'Enter the boutique', exact: true }).click();
  await page.getByRole('button', { name: quiet ? /Quiet Service A welcome/ : /Hands-On Service Personal/ }).click();
  await page.getByRole('button', { name: 'Enter with Azure', exact: true }).click();
  await page.getByRole('button', { name: 'Floor map', exact: true }).click();
  await page.getByRole('button', { name: 'Return to entrance', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.azureSpeech.length), { timeout: 20000 }).toBe(1);
}
async function send(page, message) {
  await page.getByRole('textbox', { name: 'Your message', exact: true }).fill(message);
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
}

test('quiet visit, Samantha selection, product context, multilingual variant and interruption', async ({ page }) => {
  test.setTimeout(90000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await enter(page);
  const scene = page.locator('.boutique-canvas');
  await expect(scene).toHaveAttribute('data-azure-state', 'QUIET_IDLE');
  expect(await page.evaluate(() => window.azureSpeech[0].voice)).toBe('Samantha');
  await page.getByRole('button', { name: 'Call consultant', exact: true }).click();
  await send(page, 'Tell me about The Auréole');
  await expect(page.getByRole('dialog')).toContainText('CAD 6800');
  await send(page, 'What about white gold?');
  await expect(page.getByRole('dialog')).toContainText('White gold is a listed option');
  await page.getByLabel('Store language').selectOption('fr');
  await send(page, 'Et en platine ?');
  await expect(page.getByRole('dialog')).toContainText('ne figure pas');
  await page.getByLabel('Store language').selectOption('en');
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route('**/api/consultant', async route => { if (route.request().postDataJSON().message === 'slow answer') { await held; await route.fulfill({ json: { text: 'STALE RESPONSE MUST NOT APPEAR', productIds: [] } }).catch(() => {}); } else await route.continue(); });
  await send(page, 'slow answer');
  await expect(page.locator('.typing')).toBeVisible();
  await send(page, "I'd like to browse alone");
  release();
  await expect(page.locator('.consultant-chip')).toContainText('Nearby when you need me');
  await expect(page.getByRole('dialog')).not.toContainText('STALE RESPONSE');
  await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
  await expect(scene).toHaveAttribute('data-azure-state', 'QUIET_IDLE', { timeout: 15000 });
  expect(await page.evaluate(() => window.azureSpeech.filter(s => s.text.includes('I’m Azure')).length)).toBe(1);
  expect(errors).toEqual([]);
});

test('hands-on tour preserves customer camera, pauses and respects privacy', async ({ page }) => {
  test.setTimeout(180000);
  await enter(page, false);
  const scene = page.locator('.boutique-canvas');
  const z = await scene.getAttribute('data-position-z');
  await page.getByRole('button', { name: 'Give me a tour', exact: true }).click();
  await expect(scene).toHaveAttribute('data-azure-state', 'GUIDING_TOUR');
  await expect(scene).toHaveAttribute('data-waiting-for-customer', 'true', { timeout: 100000 });
  expect(await scene.getAttribute('data-position-z')).toBe(z);
  await page.getByRole('button', { name: 'Call consultant', exact: true }).click();
  await send(page, 'Wait');
  await expect(scene).toHaveAttribute('data-associate-motion', /idle|turning-or-blocked/);
  await send(page, 'I want to browse alone');
  await expect(page.locator('.consultant-chip')).toContainText('Nearby when you need me');
  await send(page, 'I want to talk to the owner');
  await expect(page.getByRole('dialog')).toContainText('Speak with the team');
  await page.getByLabel('How can a person help?').fill('Please help with a custom design.');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Request human assistance', exact: true }).click();
  await expect(page.locator('.request-card')).toContainText('Owner queue: saved');
  await expect(page.locator('.request-card')).toContainText('not_configured');
  await page.getByRole('button', { name: 'Delete request and contact details' }).click();
  await expect(page.locator('.request-card')).toHaveCount(0);
});

test('mobile viewport loads the smaller character tier and preserves accessible collections', async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 390, height: 844 });
  const asset = page.waitForResponse(response => response.url().includes('local-azure-model?quality=mobile'));
  await page.goto('/'); expect((await asset).status()).toBe(200);
  await expect(page.locator('.boutique-canvas')).toHaveAttribute('data-human-asset', 'loaded', { timeout: 30000 });
  await page.getByRole('button', { name: 'Open collections', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Objects of affection.' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});
