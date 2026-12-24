import request from 'supertest';
import { afterEach, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { logger } from '../src/middlewares/logger.js';
import { prisma } from '../src/prisma.js';
import { login, logout, password, setCookie, signUp } from './helpers.js';

// everything the server writes, instead of printing it
function catchLog() {
  const lines: unknown[] = [];
  for (const level of ['info', 'warn', 'error'] as const) {
    vi.spyOn(logger, level).mockImplementation((...args: unknown[]) => {
      lines.push(...args.map((arg) => (arg instanceof Error ? `${arg.message} ${arg.stack}` : arg)));
    });
  }
  return lines;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it('[002-AC76] the log gets neither the password nor the session number', async () => {
  const lines = catchLog();
  const app = createApp();

  const { body, res, cookie } = await signUp(app);
  const again = await login(app, body.username);
  await login(app, body.username, 'wrong password');
  await logout(app, cookie);
  vi.spyOn(prisma.account, 'findUnique').mockRejectedValueOnce(new Error('unexpected'));
  expect((await login(app, body.username)).status).toBe(500);

  const log = JSON.stringify(lines);
  expect(log).toContain('/api/auth/register');
  expect(log).toContain('unexpected');
  for (const secret of [password, 'wrong password', ...[res, again].map((r) => setCookie(r, 'session').pair.slice('session='.length))]) {
    expect(secret.length).toBeGreaterThan(5);
    expect(log).not.toContain(secret);
  }
});

// this is how TRUST_PROXY is measured on the real hosting (ADR-0009)
it('[003-AC23] the log says how many addresses came with a request, but neither the addresses nor the key', async () => {
  vi.stubEnv('SITE_KEY', 'the-key-of-the-site');
  const lines = catchLog();
  const app = createApp();

  await request(app).get('/api/health').set({ 'X-Forwarded-For': '1.1.1.1, 2.2.2.2, 3.3.3.3', 'X-Site-Key': 'the-key-of-the-site' });
  await request(app).get('/api/health');

  expect(lines).toEqual([
    expect.stringMatching(/^GET \/api\/health 200 \d+ms, addresses: 3$/),
    expect.stringMatching(/^GET \/api\/health 200 \d+ms, addresses: 0$/),
  ]);
});
