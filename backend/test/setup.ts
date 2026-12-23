import { testDatabaseUrl } from './testDatabase.js';

// before any test file imports the server
process.env.DATABASE_URL = testDatabaseUrl();
