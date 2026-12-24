import { defineConfig, devices } from '@playwright/test';

// Checks of the published site (plan 003, D10). Starts no servers and never runs together with `npm run e2e`.
export default defineConfig({
  testDir: './e2e-live',
  reporter: [['list']],
  // the free hosting is slow, and one address has its limits
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  use: { ...devices['Desktop Chrome'] },
});
