import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  retries: 0,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5173/tiger-head-2027/',
    channel: 'msedge',
    headless: true,
    viewport: { width: 1400, height: 1000 },
    acceptDownloads: true,
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://127.0.0.1:5173/tiger-head-2027/',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
