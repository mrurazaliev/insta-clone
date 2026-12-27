import type { Express } from 'express';
import request from 'supertest';
import { beforeEach, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/prisma.js';
import { addAccount, cookieValue, listAccounts, tokenHash, withCookies } from './browserAccounts.js';
import { getAccount, setCookie, signUp } from './helpers.js';

let app: Express;
beforeEach(() => { app = createApp(); });

const switchTo = (cookies: string, username: string) =>
  request(app).post('/api/auth/switch').set('Cookie', cookies).send({ username });

async function twoAccounts() {
  const anna = await signUp(app, { locale: 'ru', theme: 'dark' });
  const boris = await signUp(app);
  const added = await addAccount(app, anna.cookie, boris.body.username);
  expect(added.status).toBe(200);
  return { anna, boris, cookies: withCookies(anna.cookie, added) };
}

it('[040-AC15] switching swaps existing sessions without a password and sends the chosen preferences', async () => {
  const { anna, boris, cookies } = await twoAccounts();
  const before = await prisma.session.count();
  const res = await switchTo(cookies, anna.body.username);
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ username: anna.body.username, locale: 'ru', theme: 'dark' });
  expect(setCookie(res, 'locale').pair).toBe('locale=ru');
  expect(setCookie(res, 'theme').pair).toBe('theme=dark');
  const after = withCookies(cookies, res);
  expect(cookieValue(after, 'session') === cookieValue(anna.cookie, 'session')).toBe(true);
  expect(cookieValue(after, 'others') === cookieValue(cookies, 'session')).toBe(true);
  expect((await getAccount(app, after)).body.username).toBe(anna.body.username);
  expect((await listAccounts(app, after)).body).toEqual({ accounts: [
    { username: anna.body.username, avatar: null, current: true },
    { username: boris.body.username, avatar: null, current: false },
  ] });
  expect(await prisma.session.count()).toBe(before);
});

it('[040-AC16] a foreign username cannot select a session from another browser', async () => {
  const { boris, cookies } = await twoAccounts();
  const outsider = await signUp(app);
  const res = await switchTo(cookies, outsider.body.username);
  expect([res.status, res.body.code]).toEqual([404, 'not_found']);
  expect(setCookie(res, 'session').line).toBe('');
  expect((await getAccount(app, cookies)).body.username).toBe(boris.body.username);
  expect((await getAccount(app, outsider.cookie)).status).toBe(200);
});

it('[040-AC16] an expired held session is refused without replacing the current session', async () => {
  const { anna, boris, cookies } = await twoAccounts();
  await prisma.session.update({
    where: { tokenHash: tokenHash(cookieValue(anna.cookie, 'session')) }, data: { expiresAt: new Date(0) },
  });
  const res = await switchTo(cookies, anna.body.username);
  expect([res.status, res.body.code]).toEqual([404, 'not_found']);
  expect(setCookie(res, 'session').line).toBe('');
  expect((await getAccount(app, cookies)).body.username).toBe(boris.body.username);
  expect((await getAccount(app, anna.cookie)).status).toBe(401);
  // Entering the password again is allowed and starts a fresh session.
  const added = await addAccount(app, cookies, anna.body.username);
  expect(added.status).toBe(200);
  expect(cookieValue(withCookies(cookies, added), 'session') === cookieValue(anna.cookie, 'session')).toBe(false);
});

it('[040-AC16] held cookies do not let a guest or an expired current session switch', async () => {
  const { anna, cookies } = await twoAccounts();
  expect((await switchTo(`others=${cookieValue(anna.cookie, 'session')}`, anna.body.username)).status).toBe(401);
  await prisma.session.update({
    where: { tokenHash: tokenHash(cookieValue(cookies, 'session')) }, data: { expiresAt: new Date(0) },
  });
  expect((await switchTo(cookies, anna.body.username)).status).toBe(401);
});

it('[040-AC16] the active account and a made-up held token cannot be selected as another account', async () => {
  const anna = await signUp(app);
  const boris = await signUp(app);
  const cookies = `${anna.cookie}; others=${'x'.repeat(43)}.${cookieValue(anna.cookie, 'session')}`;
  for (const username of [anna.body.username, boris.body.username]) {
    const res = await switchTo(cookies, username);
    expect([res.status, res.body.code]).toEqual([404, 'not_found']);
    expect(setCookie(res, 'session').line).toBe('');
  }
  expect((await getAccount(app, anna.cookie)).status).toBe(200);
});

it('[040-AC15] using a held session renews its 30 day lifetime', async () => {
  const { anna, cookies } = await twoAccounts();
  const hash = tokenHash(cookieValue(anna.cookie, 'session'));
  await prisma.session.update({ where: { tokenHash: hash }, data: { expiresAt: new Date(Date.now() + 60_000) } });
  expect((await switchTo(cookies, anna.body.username)).status).toBe(200);
  const session = await prisma.session.findUniqueOrThrow({ where: { tokenHash: hash } });
  expect(session.expiresAt.getTime() - Date.now()).toBeGreaterThan(29 * 24 * 60 * 60 * 1000);
});

it('[040-AC21] switching answers with account preferences and no sessions or email', async () => {
  const { anna, boris, cookies } = await twoAccounts();
  const res = await switchTo(cookies, anna.body.username);
  expect(res.status).toBe(200);
  expect(Object.keys(res.body).sort()).toEqual(['locale', 'theme', 'username']);
  for (const secret of [anna.body.email, boris.body.email, cookieValue(cookies, 'session'), cookieValue(cookies, 'others')]) {
    expect(JSON.stringify(res.body).includes(secret)).toBe(false);
  }
});
