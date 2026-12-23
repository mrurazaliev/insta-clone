import request from 'supertest';
import { expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';

const secrets = ['SELECT * FROM users', 'C:\\Users\\dev\\secret.ts', 'DATABASE_URL=postgresql://admin:pw@db'];

vi.mock('../src/services/health.service.js', () => ({
  checkDatabase: () => Promise.reject(new Error(secrets.join(' '))),
}));

it('[001-AC40] an unexpected error answers with a general message only', async () => {
  const res = await request(createApp()).get('/api/health');

  expect(res.status).toBe(500);
  expect(res.body).toEqual({ code: 'server_error', message: 'Internal server error' });
  for (const secret of secrets) expect(res.text).not.toContain(secret);
});
