import type { Express } from 'express';
import argon2 from 'argon2';
import request from 'supertest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/prisma.js';
import { addAccount, listAccounts, withCookies } from './browserAccounts.js';
import { getAccount, login, password, signUp, uniqueAddress } from './helpers.js';
import { fakeMail, mailSettings, tokenFor } from './mail.js';

const fresh = 'a brand new one';
let app: Express;
let mail: ReturnType<typeof fakeMail>;

beforeEach(() => {
  vi.stubEnv('TRUST_PROXY', '1');
  mailSettings();
  app = createApp();
  mail = fakeMail();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const setPassword = (token: unknown, pass: unknown = fresh, address = uniqueAddress()) =>
  request(app).post('/api/auth/reset/new').set('X-Forwarded-For', address).send({ token, password: pass });
const wrongToken = 'x'.repeat(43);
const expired = { code: 'link_expired', message: 'The link does not work any more' };

it('[043-AC9] the new password lets in, the old one does not', async () => {
  const { body } = await signUp(app);

  const res = await setPassword(await tokenFor(app, body.email, mail));

  expect(res.status).toBe(204);
  // the person logs in themselves
  expect(res.headers['set-cookie']).toBeUndefined();
  expect((await login(app, body.username)).status).toBe(401);
  expect((await login(app, body.username, fresh)).status).toBe(200);
});

it('[043-AC9] a login that wrong passwords have closed is open again', async () => {
  const { body } = await signUp(app);
  const address = uniqueAddress();
  const from = (name: string, pass: string) =>
    request(app).post('/api/auth/login').set('X-Forwarded-For', address).send({ login: name, password: pass });
  for (const name of [body.username, body.email]) for (let i = 0; i < 5; i++) await from(name, 'wrong password');
  expect((await from(body.username, password)).status).toBe(429);

  await setPassword(await tokenFor(app, body.email, mail), fresh, address);

  expect((await from(body.username, fresh)).status).toBe(200);
  expect((await from(body.email, fresh)).status).toBe(200);
});

it('[043-AC10] every session of the account ends, also among several accounts, and the others live', async () => {
  const anna = await signUp(app);
  const boris = await signUp(app);
  const phone = withCookies('', await login(app, anna.body.username));
  // Boris is open in this browser, Anna is held beside him
  const added = await addAccount(app, phone, boris.body.username);
  expect(added.status).toBe(200);
  const shared = withCookies(phone, added);
  expect((await listAccounts(app, shared)).body.accounts).toHaveLength(2);

  await setPassword(await tokenFor(app, anna.body.email, mail));

  expect((await getAccount(app, anna.cookie)).status).toBe(401);
  const left = await listAccounts(app, shared);
  expect(left.body.accounts.map(({ username }: { username: string }) => username)).toEqual([boris.body.username]);
  expect((await request(app).post('/api/auth/switch').set('Cookie', shared).send({ username: anna.body.username })).status).toBe(404);
  expect((await getAccount(app, boris.cookie)).status).toBe(200);
});

it('[043-AC10] a login with the old password that is under way gets no session', async () => {
  const { body } = await signUp(app);
  const token = await tokenFor(app, body.email, mail);
  const verify = argon2.verify.bind(argon2);
  // the password is right, and before the session is made it is changed
  vi.spyOn(argon2, 'verify').mockImplementationOnce(async (hash, plain) => {
    const right = await verify(hash, plain);
    expect((await setPassword(token)).status).toBe(204);
    return right;
  });

  expect((await login(app, body.username)).status).toBe(401);
  expect(await prisma.session.count({ where: { account: { email: body.email } } })).toBe(0);
});

it('[043-AC11] a used, a replaced, an expired and a made-up link are refused in the same way', async () => {
  const { body } = await signUp(app);
  const replaced = await tokenFor(app, body.email, mail);
  const used = await tokenFor(app, body.email, mail);
  const answers = [await setPassword(replaced, 'not this one')];
  expect((await setPassword(used)).status).toBe(204);
  answers.push(await setPassword(used, 'not this one'), await setPassword(wrongToken, 'not this one'));

  const late = await tokenFor(app, body.email, mail);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + 30 * 60_000);
  answers.push(await setPassword(late, 'not this one'));

  for (const res of answers) expect([res.status, res.body]).toEqual([410, expired]);
  expect((await login(app, body.username, fresh)).status).toBe(200);
});

it('[043-AC11] a link works to the end of its 30 minutes', async () => {
  const { body } = await signUp(app);
  const token = await tokenFor(app, body.email, mail);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + 29 * 60_000);

  expect((await setPassword(token)).status).toBe(204);
});

it('[043-AC11] of two changes at once one passes', async () => {
  const { body } = await signUp(app);
  const token = await tokenFor(app, body.email, mail);

  const results = await Promise.all(['the first one', 'the second one'].map((pass) => setPassword(token, pass)));

  expect(results.map(({ status }) => status).sort()).toEqual([204, 410]);
  const winner = results[0]!.status === 204 ? 'the first one' : 'the second one';
  expect((await login(app, body.username, winner)).status).toBe(200);
});

it('[043-AC12] a password that is too short or too long is refused, and the link still works', async () => {
  const { body } = await signUp(app);
  const token = await tokenFor(app, body.email, mail);

  for (const pass of ['1234567', 'a'.repeat(129), null]) expect((await setPassword(token, pass)).status).toBe(400);

  expect((await login(app, body.username)).status).toBe(200);
  expect((await setPassword(token, '12345678')).status).toBe(204);
});

it('[043-AC13] twenty wrong links close the address for 15 minutes', async () => {
  const { body } = await signUp(app);
  const token = await tokenFor(app, body.email, mail);
  const address = uniqueAddress();
  for (let i = 0; i < 20; i++) expect((await setPassword(wrongToken, fresh, address)).status).toBe(410);

  const closed = await setPassword(token, fresh, address);
  expect([closed.status, closed.body.code, closed.body.minutes]).toEqual([429, 'too_many_attempts', 15]);

  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + 15 * 60_000);
  expect((await setPassword(token, fresh, address)).status).toBe(204);
});
