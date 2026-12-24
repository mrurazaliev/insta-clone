import setup from './globalSetup.js';
import { testDatabaseUrl } from './testDatabase.js';

// The server of the browser tests: the real one, on the test database.
setup();
process.env.DATABASE_URL = testDatabaseUrl();
await import('../src/server.js');
