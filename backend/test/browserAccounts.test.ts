import type { Express } from 'express';
import request from 'supertest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/prisma.js';
import { addAccount, cookieValue, listAccounts, tokenHash, withCookies } from './browserAccounts.js';
import { getAccount, login, setCookie, signUp, uniqueName } from './helpers.js';

let app: Express;
beforeEach(() => {
  vi.stubEnv('TRUST_PROXY', '1');
  app = createApp();
});
afterEach(() => vi.unstubAllEnvs());

it('[040-AC21] a guest cannot list or add browser accounts', async () => {
  expect((await request(app).get('/api/auth/accounts')).status).toBe(401);
  expect((await request(app).post('/api/auth/accounts').send({ login: 'anna', password: 'wrong' })).status).toBe(401);
});

it('[040-AC21] the list contains only username, avatar and current', async () => {
  const anna = await signUp(app);
  const res = await listAccounts(app, anna.cookie);
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ accounts: [{ username: anna.body.username, avatar: null, current: true }] });
});

it('[040-AC13] adding by email opens the account and keeps the previous session', async () => {
  const anna = await signUp(app);
  const boris = await signUp(app, { locale: 'ru', theme: 'dark' });
  const res = await addAccount(app, anna.cookie, ` ${boris.body.email.toUpperCase()} `);
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ username: boris.body.username, locale: 'ru', theme: 'dark' });
  expect(setCookie(res, 'locale').pair).toBe('locale=ru');
  expect(setCookie(res, 'theme').pair).toBe('theme=dark');
  expect(cookieValue(withCookies(anna.cookie, res), 'others') === cookieValue(anna.cookie, 'session')).toBe(true);
  expect((await getAccount(app, withCookies(anna.cookie, res))).body.username).toBe(boris.body.username);
  expect((await getAccount(app, anna.cookie)).status).toBe(200);
  const listed = await listAccounts(app, withCookies(anna.cookie, res));
  expect(listed.body).toEqual({ accounts: [
    { username: boris.body.username, avatar: null, current: true },
    { username: anna.body.username, avatar: null, current: false },
  ] });
});

it('[040-AC20] adding the current account twice creates neither a row nor a session', async () => {
  const anna = await signUp(app);
  let cookies = anna.cookie;
  for (let i = 0; i < 2; i++) {
    const res = await addAccount(app, cookies, anna.body.username);
    expect(res.status).toBe(200);
    cookies = withCookies(cookies, res);
  }
  expect((await listAccounts(app, cookies)).body.accounts).toHaveLength(1);
  expect(await prisma.session.count({ where: { account: { username: anna.body.username } } })).toBe(1);
});

it('[040-AC20] adding a held account again reuses its session without a duplicate', async () => {
  const anna = await signUp(app);
  const boris = await signUp(app);
  const first = await addAccount(app, anna.cookie, boris.body.username);
  expect(first.status).toBe(200);
  const second = await addAccount(app, withCookies(anna.cookie, first), anna.body.username);
  expect(second.status).toBe(200);
  const cookies = withCookies(withCookies(anna.cookie, first), second);
  expect((await listAccounts(app, cookies)).body.accounts).toHaveLength(2);
  expect(cookieValue(cookies, 'session') === cookieValue(anna.cookie, 'session')).toBe(true);
  expect(await prisma.session.count({ where: { account: { username: anna.body.username } } })).toBe(1);
});

it('[040-AC20] a sixth account is refused and the current account stays open', async () => {
  const people = [];
  for (let i = 0; i < 6; i++) people.push(await signUp(app));
  let cookies = people[0]!.cookie;
  for (const person of people.slice(1, 5)) {
    const res = await addAccount(app, cookies, person.body.username);
    expect(res.status).toBe(200);
    cookies = withCookies(cookies, res);
  }
  expect((await listAccounts(app, cookies)).body.accounts).toHaveLength(5);
  const sixth = await addAccount(app, cookies, people[5]!.body.username);
  expect(sixth.status).toBe(429);
  expect(sixth.body.code).toBe('too_many_accounts');
  expect(setCookie(sixth, 'session').line).toBe('');
  expect(setCookie(sixth, 'others').line).toBe('');
  expect((await getAccount(app, cookies)).body.username).toBe(people[4]!.body.username);
  expect(await prisma.session.count({ where: { account: { username: people[5]!.body.username } } })).toBe(1);
  // A duplicate is still allowed when all five slots are occupied.
  const duplicate = await addAccount(app, cookies, people[0]!.body.username);
  expect(duplicate.status).toBe(200);
  expect((await listAccounts(app, withCookies(cookies, duplicate))).body.accounts).toHaveLength(5);
});

it('[040-AC14] wrong credentials change neither browser cookie nor current account', async () => {
  const anna = await signUp(app);
  const boris = await signUp(app);
  for (const name of [boris.body.username, uniqueName()]) {
    const res = await addAccount(app, anna.cookie, name, 'wrong password');
    expect([res.status, res.body.code]).toEqual([401, 'wrong_credentials']);
    expect(setCookie(res, 'session').line).toBe('');
    expect(setCookie(res, 'others').line).toBe('');
    expect((await getAccount(app, anna.cookie)).body.username).toBe(anna.body.username);
  }
});

it('[040-AC14] failed additions consume the same login limit as ordinary login', async () => {
  const anna = await signUp(app);
  const boris = await signUp(app);
  for (let i = 0; i < 5; i++) expect((await addAccount(app, anna.cookie, boris.body.username, 'wrong password')).status).toBe(401);
  const res = await login(app, boris.body.username);
  expect([res.status, res.body.code]).toEqual([429, 'too_many_attempts']);
  expect((await getAccount(app, anna.cookie)).body.username).toBe(anna.body.username);
});

it('[040-AC14] the ordinary login limit also applies when adding an account', async () => {
  const anna = await signUp(app);
  const boris = await signUp(app);
  for (let i = 0; i < 5; i++) expect((await login(app, boris.body.username, 'wrong password')).status).toBe(401);
  expect((await addAccount(app, anna.cookie, boris.body.username)).body.code).toBe('too_many_attempts');
});

it('[040-AC16] expired, unknown and duplicate held sessions do not enter the list', async () => {
  const anna = await signUp(app);
  const boris = await signUp(app);
  const old = cookieValue(boris.cookie, 'session');
  await prisma.session.update({ where: { tokenHash: tokenHash(old) }, data: { expiresAt: new Date(0) } });
  const token = cookieValue(anna.cookie, 'session');
  const res = await listAccounts(app, `${anna.cookie}; others=${old}.${token}.${'x'.repeat(43)}.${old}`);
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ accounts: [{ username: anna.body.username, avatar: null, current: true }] });
  expect(cookieValue(withCookies(anna.cookie, res), 'others')).toBe('');
});

it('[040-AC21] held tokens stay in a protected cookie and only their hashes enter the database', async () => {
  const anna = await signUp(app);
  const boris = await signUp(app);
  const res = await addAccount(app, anna.cookie, boris.body.username);
  expect(res.status).toBe(200);
  for (const name of ['session', 'others']) {
    const { line } = setCookie(res, name);
    for (const option of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/', 'Max-Age=2592000']) expect(line.includes(option)).toBe(true);
  }
  const current = cookieValue(withCookies(anna.cookie, res), 'session');
  const held = cookieValue(anna.cookie, 'session');
  const rows = await prisma.session.findMany({ where: { tokenHash: { in: [tokenHash(current), tokenHash(held)] } } });
  expect(rows).toHaveLength(2);
  for (const token of [current, held]) expect(JSON.stringify(rows).includes(token)).toBe(false);
  const listed = await listAccounts(app, withCookies(anna.cookie, res));
  for (const secret of [current, held, anna.body.email, boris.body.email, 'passwordHash', 'tokenHash', 'accountId']) {
    expect(JSON.stringify(listed.body).includes(secret)).toBe(false);
    expect(JSON.stringify(res.body).includes(secret)).toBe(false);
  }
});
