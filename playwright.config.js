import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './e2e',
  timeout: 45000,
  use: { baseURL: 'http://127.0.0.1:3001', browserName: 'webkit', headless: true },
  webServer: { command: 'npm run build && npm start', url: 'http://127.0.0.1:3001', reuseExistingServer: true, timeout: 30000 },
});
