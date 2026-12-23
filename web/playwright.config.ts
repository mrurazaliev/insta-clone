import { defineConfig, devices } from '@playwright/test';

// own ports, so a running dev server is not touched
const webUrl = 'http://localhost:3100';
const apiUrl = 'http://localhost:4100';

export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  reporter: [['list']],
  use: { baseURL: webUrl, ...devices['Desktop Chrome'] },
  webServer: [
    {
      command: 'npx tsx --env-file-if-exists=.env src/server.ts',
      cwd: '../backend',
      env: { PORT: '4100' },
      port: 4100,
    },
    {
      // the production build, as it will run on the server
      command: 'npx next build && npx next start -p 3100',
      env: { E2E: '1', BACKEND_URL: apiUrl },
      url: webUrl,
      timeout: 180_000,
    },
  ],
});
