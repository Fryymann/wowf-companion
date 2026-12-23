import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  workers: 1, // Every test resets the one shared emulator.
  timeout: 30_000,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:5180', channel: 'chrome', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'phone', use: { ...devices['Pixel 7'], channel: 'chrome' } },
  ],
  webServer: { command: 'npm run dev', url: 'http://127.0.0.1:5180', reuseExistingServer: false },
});
