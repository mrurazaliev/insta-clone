import { expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { logger } from '../src/middlewares/logger.js';
import { prisma } from '../src/prisma.js';
import { login, logout, password, setCookie, signUp } from './helpers.js';

it('[002-AC76] the log gets neither the password nor the session number', async () => {
  const lines: unknown[] = [];
  for (const level of ['info', 'warn', 'error'] as const) {
    vi.spyOn(logger, level).mockImplementation((...args: unknown[]) => {
      lines.push(...args.map((arg) => (arg instanceof Error ? `${arg.message} ${arg.stack}` : arg)));
    });
  }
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
