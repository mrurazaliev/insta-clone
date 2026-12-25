import { expect, it } from 'vitest';
import { getAccount, unknownSession } from './helpers.js';

// localhost is two addresses (IPv6 and IPv4), and Node reports a double refusal in its own way.
// Port 1 has no database.
it('[001-AC30] answers 503 when the database at localhost is stopped', async () => {
  process.env.DATABASE_URL = 'postgresql://user:password@localhost:1/insta_clone';
  const { createApp } = await import('../src/app.js');

  const res = await getAccount(createApp(), unknownSession);

  expect(res.status).toBe(503);
  expect(res.body.code).toBe('service_unavailable');
});
