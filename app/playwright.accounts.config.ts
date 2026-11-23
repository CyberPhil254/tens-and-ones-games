import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// The browser tests of accounts and sync. They need the local Supabase (started from supabase/migrations/)
// and the app built with its address: `npm run e2e:accounts` does both. See scripts/accounts-check.mjs.
const localChromium = '/opt/pw-browsers/chromium';
const executablePath =
  process.env.PW_CHROMIUM_PATH ?? (!process.env.CI && existsSync(localChromium) ? localChromium : undefined);

export default defineConfig({
  testDir: 'e2e-accounts',
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  // One at a time: the tests share one database and one mailbox.
  workers: 1,
  timeout: 90_000,
  use: {
    baseURL: 'http://localhost:4175',
    trace: 'off',
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    { name: 'phone', use: { viewport: { width: 400, height: 800 }, hasTouch: true } },
    { name: 'laptop', use: { viewport: { width: 1280, height: 800 } }, grep: /@both/ },
  ],
  webServer: {
    command: 'npx vite preview --outDir dist-accounts --port 4175 --strictPort',
    url: 'http://localhost:4175',
    reuseExistingServer: !process.env.CI,
  },
});
