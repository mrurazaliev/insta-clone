import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/prisma.js';
import { getAccount, password, register, newAccount, setCookie, signUp } from './helpers.js';

const app = createApp();
const day = 24 * 60 * 60 * 1000;
const maxAge = 30 * 24 * 60 * 60;

const tokenOf = (cookie: string) => cookie.replace('session=', '');
const hashOf = (cookie: string) => createHash('sha256').update(tokenOf(cookie)).digest('hex');
const setEnd = (cookie: string, fromNow: number) =>
  prisma.session.update({ where: { tokenHash: hashOf(cookie) }, data: { expiresAt: new Date(Date.now() + fromNow) } });

it('[002-AC11] registration lets the person in at once', async () => {
  const { body, cookie } = await signUp(app);

  const res = await getAccount(app, cookie);

  expect(res.status).toBe(200);
  expect(res.body).toEqual({ username: body.username, locale: 'en', theme: 'device' });
});

it('[002-AC11] the answer also sets the language and theme of the account', async () => {
  const { res } = await signUp(app, { locale: 'ru', theme: 'dark' });

  expect(setCookie(res, 'locale').pair).toBe('locale=ru');
  expect(setCookie(res, 'theme').pair).toBe('theme=dark');
});

describe('the session ends after 30 days without visits', () => {
  it('[002-AC26] a visit starts the 30 days again', async () => {
    const { cookie } = await signUp(app);

    for (let visit = 0; visit < 2; visit++) {
      // 29 days have passed since the last one
      await setEnd(cookie, day);

      const res = await getAccount(app, cookie);

      expect(res.status).toBe(200);
      expect(setCookie(res, 'session').line).toContain(`Max-Age=${maxAge}`);
      const row = await prisma.session.findUnique({ where: { tokenHash: hashOf(cookie) } });
      expect(row!.expiresAt.getTime() - Date.now()).toBeGreaterThan(29.9 * day);
    }
  });

  it('[002-AC27] after 30 days login is needed', async () => {
    const { cookie } = await signUp(app);
    await setEnd(cookie, -1000);

    const res = await getAccount(app, cookie);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ code: 'login_required', message: 'Login required' });
  });

  it('[002-AC27] no cookie or a made-up one is not a session', async () => {
    for (const cookie of ['', 'session=', 'session=abc', 'session=%E0%A4%A']) {
      expect((await getAccount(app, cookie)).status).toBe(401);
    }
  });
});

it('[002-AC49] the cookie goes only over a protected connection and not with foreign requests', async () => {
  const { res } = await signUp(app);
  const { line } = setCookie(res, 'session');

  expect(line).toContain('Secure');
  expect(line).toContain('HttpOnly');
  expect(line).toContain('SameSite=Lax');
  expect(line).toContain('Path=/');
});

it('[002-AC51] every session has a new random number, not the one the browser sent', async () => {
  const sent = 'session=attacker-chosen';
  const first = await register(app, newAccount()).set('Cookie', sent);
  const second = await register(app, newAccount()).set('Cookie', sent);
  const [a, b] = [setCookie(first, 'session').pair, setCookie(second, 'session').pair];

  expect(Buffer.from(tokenOf(a), 'base64url')).toHaveLength(32);
  expect(a).not.toBe(b);
  expect(a).not.toBe(sent);
});

it('[002-AC52] neither the password nor the session number is in the database', async () => {
  const { body, cookie } = await signUp(app);

  const account = await prisma.account.findUnique({
    where: { username: body.username },
    select: { passwordHash: true, sessions: true },
  });
  const stored = JSON.stringify(account);

  expect(stored).not.toContain(password);
  expect(stored).not.toContain(tokenOf(cookie));
  expect(account!.sessions.map((session) => session.tokenHash)).toEqual([hashOf(cookie)]);
});
