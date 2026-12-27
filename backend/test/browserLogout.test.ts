import type { Express } from 'express';
import request from 'supertest';
import { beforeEach, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/prisma.js';
import { addAccount, cookieValue, listAccounts, tokenHash, withCookies } from './browserAccounts.js';
import { getAccount, login, logout, newAccount, register, setCookie, signUp } from './helpers.js';

let app: Express;
beforeEach(() => { app = createApp(); });

const remove = (cookies: string, username: string) =>
  request(app).delete(`/api/auth/accounts/${username}`).set('Cookie', cookies);

async function twoAccounts() {
  const anna = await signUp(app);
  const boris = await signUp(app);
  const added = await addAccount(app, anna.cookie, boris.body.username);
  expect(added.status).toBe(200);
  return { anna, boris, cookies: withCookies(anna.cookie, added) };
}

it('[040-AC18] removing a held account ends only its browser session', async () => {
  const { anna, boris, cookies } = await twoAccounts();
  const anotherDevice = setCookie(await login(app, anna.body.username), 'session').pair;
  const res = await remove(cookies, anna.body.username);
  expect(res.status).toBe(204);
  expect(res.text).toBe('');
  expect(setCookie(res, 'session').line).toBe('');
  const after = withCookies(cookies, res);
  expect(cookieValue(after, 'others')).toBe('');
  expect((await getAccount(app, anna.cookie)).status).toBe(401);
  expect(await prisma.session.count({ where: { tokenHash: tokenHash(cookieValue(anna.cookie, 'session')) } })).toBe(0);
  expect((await getAccount(app, after)).body.username).toBe(boris.body.username);
  expect((await getAccount(app, anotherDevice)).status).toBe(200);
  expect((await listAccounts(app, after)).body.accounts).toHaveLength(1);
});

it('[040-AC18] removing one held account keeps the other held accounts', async () => {
  const { anna, cookies } = await twoAccounts();
  const vera = await signUp(app);
  const added = await addAccount(app, cookies, vera.body.username);
  expect(added.status).toBe(200);
  const before = withCookies(cookies, added);
  const res = await remove(before, anna.body.username);
  expect(res.status).toBe(204);
  const after = withCookies(before, res);
  expect((await listAccounts(app, after)).body.accounts).toHaveLength(2);
  expect((await getAccount(app, `session=${cookieValue(cookies, 'session')}`)).status).toBe(200);
  expect((await getAccount(app, after)).body.username).toBe(vera.body.username);
});

it('[040-AC18] a foreign name and the active account cannot be removed', async () => {
  const { boris, cookies } = await twoAccounts();
  const outsider = await signUp(app);
  for (const username of [outsider.body.username, boris.body.username]) {
    const res = await remove(cookies, username);
    expect([res.status, res.body.code]).toEqual([404, 'not_found']);
    expect(setCookie(res, 'session').line).toBe('');
    expect(setCookie(res, 'others').line).toBe('');
  }
  expect((await getAccount(app, outsider.cookie)).status).toBe(200);
  expect((await listAccounts(app, cookies)).body.accounts).toHaveLength(2);
});

it('[040-AC18] a guest cannot remove an account using only others', async () => {
  const anna = await signUp(app);
  const res = await remove(`others=${cookieValue(anna.cookie, 'session')}`, anna.body.username);
  expect(res.status).toBe(401);
  expect((await getAccount(app, anna.cookie)).status).toBe(200);
});

it('[040-AC18] an expired held session is not an available account to remove', async () => {
  const { anna, boris, cookies } = await twoAccounts();
  await prisma.session.update({
    where: { tokenHash: tokenHash(cookieValue(anna.cookie, 'session')) }, data: { expiresAt: new Date(0) },
  });
  const res = await remove(cookies, anna.body.username);
  expect([res.status, res.body.code]).toEqual([404, 'not_found']);
  expect((await getAccount(app, cookies)).body.username).toBe(boris.body.username);
});

it('[040-AC19] logout ends every browser session and leaves other devices logged in', async () => {
  const { anna, boris, cookies } = await twoAccounts();
  const otherAnna = setCookie(await login(app, anna.body.username), 'session').pair;
  const current = `session=${cookieValue(cookies, 'session')}`;
  const res = await logout(app, cookies);
  expect(res.status).toBe(204);
  for (const name of ['session', 'others']) expect(setCookie(res, name).line).toContain('Expires=Thu, 01 Jan 1970');
  for (const cookie of [anna.cookie, current]) expect((await getAccount(app, cookie)).status).toBe(401);
  const hashes = [cookieValue(anna.cookie, 'session'), cookieValue(cookies, 'session')].map(tokenHash);
  expect(await prisma.session.count({ where: { tokenHash: { in: hashes } } })).toBe(0);
  for (const cookie of [otherAnna, boris.cookie]) expect((await getAccount(app, cookie)).status).toBe(200);
});

it('[040-AC19] logout revokes even expired held tokens and tolerates malformed cookie entries', async () => {
  const { anna, cookies } = await twoAccounts();
  const held = cookieValue(anna.cookie, 'session');
  await prisma.session.update({ where: { tokenHash: tokenHash(held) }, data: { expiresAt: new Date(0) } });
  const res = await logout(app, `session=${cookieValue(cookies, 'session')}; others=${held}.${held}.bad.%broken`);
  expect(res.status).toBe(204);
  expect(await prisma.session.count({ where: { tokenHash: tokenHash(held) } })).toBe(0);
});

it('[040-AC19] logout still requires the active login', async () => {
  const anna = await signUp(app);
  expect((await logout(app, `others=${cookieValue(anna.cookie, 'session')}`)).status).toBe(401);
  expect((await getAccount(app, anna.cookie)).status).toBe(200);
});

it('[040-AC19] guest login revokes leftover others and starts a clean browser list', async () => {
  const anna = await signUp(app);
  const boris = await signUp(app);
  const anotherDevice = setCookie(await login(app, anna.body.username), 'session').pair;
  const held = [anna.cookie, boris.cookie].map((cookie) => cookieValue(cookie, 'session')).join('.');
  const res = await login(app, anna.body.username).set('Cookie', `others=${held}`);
  expect(res.status).toBe(200);
  expect(setCookie(res, 'others').line).toContain('Expires=Thu, 01 Jan 1970');
  for (const cookie of [anna.cookie, boris.cookie]) expect((await getAccount(app, cookie)).status).toBe(401);
  expect((await getAccount(app, anotherDevice)).status).toBe(200);
  const cookies = withCookies(`others=${held}`, res);
  expect((await listAccounts(app, cookies)).body.accounts).toHaveLength(1);
  expect((await getAccount(app, cookies)).body.username).toBe(anna.body.username);
});

it('[040-AC19] guest registration revokes leftover others without ending another device', async () => {
  const anna = await signUp(app);
  const anotherDevice = setCookie(await login(app, anna.body.username), 'session').pair;
  const held = cookieValue(anna.cookie, 'session');
  const body = newAccount();
  const res = await register(app, body).set('Cookie', `others=${held}`);
  expect(res.status).toBe(201);
  expect(setCookie(res, 'others').line).toContain('Expires=Thu, 01 Jan 1970');
  expect((await getAccount(app, anna.cookie)).status).toBe(401);
  expect((await getAccount(app, anotherDevice)).status).toBe(200);
  expect((await getAccount(app, withCookies(`others=${held}`, res))).body.username).toBe(body.username);
});

it('[040-AC14] a failed guest login or registration leaves held sessions intact', async () => {
  const anna = await signUp(app);
  const held = `others=${cookieValue(anna.cookie, 'session')}`;
  const badLogin = await login(app, anna.body.username, 'wrong password').set('Cookie', held);
  const taken = await register(app, newAccount({ username: anna.body.username })).set('Cookie', held);
  expect([badLogin.status, taken.status]).toEqual([401, 409]);
  for (const res of [badLogin, taken]) expect(setCookie(res, 'others').line).toBe('');
  expect((await getAccount(app, anna.cookie)).status).toBe(200);
});
