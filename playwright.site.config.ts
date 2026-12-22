import { defineConfig } from '@playwright/test';

/** Tests the built site in `dist/`, not the dev server. */
export default defineConfig({
  testDir: 'e2e-build',
  timeout: 60_000,
  retries: process.env.CI ? 2 : 0,
  use: { baseURL: 'http://localhost:5198/games/muscle-memories/', channel: process.env.CI ? undefined : 'chrome', actionTimeout: 6000 },
  webServer: { command: 'npm run build && node scripts/serve-dist.mjs 5198', url: 'http://localhost:5198/games/muscle-memories/', env: { SITE_URL: 'https://play.example.com' } },
});
