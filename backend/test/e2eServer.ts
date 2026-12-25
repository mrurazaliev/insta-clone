import setup from './globalSetup.js';
import { startStorage } from './storage.js';
import { testDatabaseUrl } from './testDatabase.js';

// The server of the browser tests: the real one, on the test database and with the storage of the tests.
setup();
process.env.DATABASE_URL = testDatabaseUrl();
// the browser of the tests opens photos from it (web/playwright.config.ts)
await startStorage(4102);
await import('../src/server.js');
