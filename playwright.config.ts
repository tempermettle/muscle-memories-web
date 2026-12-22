import { defineConfig, devices } from '@playwright/test';

// Locally this uses the Chrome you already have. CI installs its own Chromium.
const channel = process.env.CI ? undefined : 'chrome';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // Shared build machines are slower, and a browser there can hiccup.
  timeout: process.env.CI ? 120_000 : 40_000,
  retries: process.env.CI ? 2 : 0,
  use: { baseURL: 'http://localhost:5199', channel, actionTimeout: 6000 },
  webServer: { command: 'npm run dev -- --port 5199 --strictPort', url: 'http://localhost:5199', reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { ...devices['Pixel 7'], channel, viewport: { width: 360, height: 740 } } },
  ],
});
