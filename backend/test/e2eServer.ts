import setup from './globalSetup.js';
import { startStorage } from './storage.js';
import { testDatabaseUrl } from './testDatabase.js';

// The server of the browser tests: the real one, on the test database and with the storage of the tests.
setup();
process.env.DATABASE_URL = testDatabaseUrl();
// the browser of the tests opens photos from it (web/playwright.config.ts)
const { files } = await startStorage(4102);
// letters go into the same storage, under the address of the person: nothing leaves this computer (web/e2e/reset.spec.ts)
Object.assign(process.env, { BREVO_API_KEY: 'nothing', MAIL_FROM: 'letters@example.com', SITE_URL: 'http://localhost:3100' });
globalThis.fetch = async (_url, init) => {
  const { to, textContent } = JSON.parse(String(init!.body)) as { to: { email: string }[]; textContent: string };
  files.set(`letters/${to[0]!.email}`, { body: Buffer.from(textContent), type: 'text/plain; charset=utf-8', cacheControl: 'no-store' });
  return new Response('{}', { status: 201 });
};
await import('../src/server.js');
