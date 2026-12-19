import { webkit } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { writeFileSync, mkdirSync, existsSync, unlinkSync } from 'node:fs';

const statusFile = new URL('../private-character-work/store-launch-status.json', import.meta.url);
process.on('uncaughtException', error => {
  writeFileSync(statusFile, JSON.stringify({ state: 'failed', error: error.message }));
  process.exit(1);
});
writeFileSync(statusFile, JSON.stringify({ state: 'launching' }));

const profile = fileURLToPath(new URL('../private-character-work/azure-browser-profile/', import.meta.url));
mkdirSync(profile, { recursive: true });
const browser = await webkit.launchPersistentContext(profile, { headless: false, viewport: { width: 1200, height: 900 } });
const page = browser.pages()[0] || await browser.newPage();
const focusRequest = new URL('../private-character-work/focus-azure.request', import.meta.url);
const focusAzure = async () => {
  await page.bringToFront();
  const close = page.getByRole('button', { name: 'Close dialog', exact: true });
  if (await close.isVisible()) await close.click();
  await page.getByRole('button', { name: 'Floor map', exact: true }).click();
  await page.getByRole('button', { name: 'Engagement', exact: true }).click();
};
page.setDefaultTimeout(60000);
let releaseRings;
const characterFirst = new Promise(resolve => { releaseRings = resolve; });
await page.route('**/*-verified.glb*', async route => { await characterFirst; await route.continue().catch(() => {}); });
await page.goto('http://127.0.0.1:3001/?preview=carla-in-store', { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: /Already acquainted/ }).click();
await page.getByRole('button', { name: 'Enter with Azure', exact: true }).click();
await page.getByLabel('Load local scanned associate').setInputFiles(
  fileURLToPath(new URL('../private-character-work/rp_carla_rigged_001.glb', import.meta.url)),
);
await page.waitForFunction(() => {
  const element = document.querySelector('.boutique-canvas');
  return element?.dataset.humanAsset === 'loaded' && element.dataset.characterSource === 'local-scan';
}, {}, { timeout: 180000 });
// Entrance return places the visitor in the open front aisle without waiting for the intro.
await page.bringToFront();
await focusAzure();
releaseRings();
console.log('Carla scanned model loaded in the local boutique. Leave this window open.');
writeFileSync(statusFile, JSON.stringify({ state: 'loaded', characters: { azure: 'Carla' }, source: await page.locator('.boutique-canvas').getAttribute('data-character-source') }));
let focusing = false;
const timer = setInterval(async () => {
  if (focusing || !existsSync(focusRequest)) return;
  focusing = true; unlinkSync(focusRequest);
  try { await focusAzure(); } catch (error) { console.error(error.message); }
  finally { focusing = false; }
}, 1000);
await new Promise(resolve => browser.on('close', resolve));
clearInterval(timer);
