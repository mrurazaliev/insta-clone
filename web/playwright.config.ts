import { defineConfig, devices } from '@playwright/test';

// own ports, so a running dev server is not touched
const webUrl = 'http://localhost:3100';
const apiUrl = 'http://localhost:4100';
// the server answers only the site, as when published (ADR-0009)
const siteKey = 'the-key-of-the-test-site';
// the storage that the test server starts next to itself
const filesUrl = 'http://127.0.0.1:4102';

export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  reporter: [['list']],
  use: { baseURL: webUrl, ...devices['Desktop Chrome'] },
  webServer: [
    {
      // on the test database; TRUST_PROXY lets every test have its own address
      command: 'npx tsx test/e2eServer.ts',
      cwd: '../backend',
      env: { PORT: '4100', TRUST_PROXY: '1', SITE_KEY: siteKey },
      port: 4100,
    },
    {
      // the production build, as it will run on the server
      command: 'npx next build && npx next start -p 3100',
      env: { E2E: '1', BACKEND_URL: apiUrl, SITE_KEY: siteKey, FILES_ENDPOINT: filesUrl },
      url: webUrl,
      timeout: 180_000,
    },
    { command: 'node e2e/silent-server.mjs', port: 4101 },
    {
      // the same build, whose session check (proxy.ts) gets no answer
      command: 'npx next start -p 3101',
      env: { BACKEND_URL: 'http://localhost:4101' },
      port: 3101,
    },
  ],
});
