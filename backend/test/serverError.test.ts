import { expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/prisma.js';
import { getAccount, unknownSession } from './helpers.js';

const secrets = ['SELECT * FROM users', 'C:\\Users\\dev\\secret.ts', 'DATABASE_URL=postgresql://admin:pw@db'];

it('[001-AC40] an unexpected error answers with a general message only', async () => {
  vi.spyOn(prisma.session, 'findUnique').mockRejectedValueOnce(new Error(secrets.join(' ')));

  const res = await getAccount(createApp(), unknownSession);

  expect(res.status).toBe(500);
  expect(res.body).toEqual({ code: 'server_error', message: 'Internal server error' });
  for (const secret of secrets) expect(res.text).not.toContain(secret);
});
