import argon2 from 'argon2';
import type { Express } from 'express';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { login, newAccount, password, register, signUp, uniqueName } from './helpers.js';

const minute = 60_000;
let app: Express;

beforeEach(() => {
  vi.stubEnv('TRUST_PROXY', '1');
  app = createApp();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const loginFrom = (address: string, name: string, pass = password, target = app) =>
  request(target).post('/api/auth/login').set('X-Forwarded-For', address).send({ login: name, password: pass });

async function wrong(times: number, name: string, address = '1.1.1.1') {
  const statuses: number[] = [];
  for (let i = 0; i < times; i++) statuses.push((await loginFrom(address, name, 'wrong password')).status);
  return statuses;
}

const freezeTime = () => vi.useFakeTimers({ toFake: ['Date'] });
const pass = (ms: number) => vi.setSystemTime(Date.now() + ms);

describe('wrong passwords for one login', () => {
  it('[002-AC56] the fifth closes the login for this address', async () => {
    const { body } = await signUp(app);

    expect(await wrong(5, body.username)).toEqual([401, 401, 401, 401, 401]);
    const sixth = await loginFrom('1.1.1.1', body.username, 'wrong password');

    expect(sixth.status).toBe(429);
    expect(sixth.body).toEqual({ code: 'too_many_attempts', message: 'Too many attempts', minutes: 15 });
    // the email of the same account is another login
    expect((await loginFrom('1.1.1.1', body.email)).status).toBe(200);
  });

  it('[002-AC57] even the right password is refused, the minutes are rounded up', async () => {
    const { body } = await signUp(app);
    freezeTime();
    await wrong(5, body.username);

    pass(13.5 * minute);
    const closed = await loginFrom('1.1.1.1', body.username);
    pass(2 * minute);
    const open = await loginFrom('1.1.1.1', body.username);

    expect([closed.status, closed.body.minutes]).toEqual([429, 2]);
    expect(open.status).toBe(200);
  });

  it('[002-AC58] the owner gets in from another address', async () => {
    const { body } = await signUp(app);
    await wrong(5, body.username);

    expect((await loginFrom('2.2.2.2', body.username)).status).toBe(200);
  });

  it('[002-AC60] an unknown login is counted and answered like a real one', async () => {
    const { body } = await signUp(app);
    const answers = async (name: string, address: string) => {
      const list = [];
      for (let i = 0; i < 6; i++) {
        const res = await loginFrom(address, name, 'wrong password');
        list.push([res.status, res.body]);
      }
      return list;
    };

    expect(await answers(uniqueName(), '3.3.3.3')).toEqual(await answers(body.username, '4.4.4.4'));
  });

  it('[002-AC61] a burst checks no more passwords than the limit', async () => {
    const { body } = await signUp(app);
    const verify = vi.spyOn(argon2, 'verify');

    const results = await Promise.all(Array.from({ length: 30 }, () => loginFrom('1.1.1.1', body.username, 'wrong password')));

    expect(verify.mock.calls.length).toBeLessThanOrEqual(5);
    expect(results.filter((res) => res.status === 429)).toHaveLength(25);
  });

  it('[002-AC67] a right password clears the count of the login, not of the address', async () => {
    const { body } = await signUp(app);

    for (let round = 0; round < 4; round++) {
      expect(await wrong(4, body.username)).toEqual([401, 401, 401, 401]);
      expect((await loginFrom('1.1.1.1', body.username)).status).toBe(200);
    }
    // 16 wrong so far: four more close the whole address
    await wrong(4, uniqueName());

    expect((await loginFrom('1.1.1.1', body.username)).status).toBe(429);
  });
});

describe('wrong passwords from one address', () => {
  it('[002-AC59] the twentieth closes every login from there', async () => {
    const { body } = await signUp(app);
    for (let i = 0; i < 20; i++) expect(await wrong(1, uniqueName())).toEqual([401]);

    const closed = await loginFrom('1.1.1.1', body.username);

    expect([closed.status, closed.body.code, closed.body.minutes]).toEqual([429, 'too_many_attempts', 15]);
    expect((await loginFrom('2.2.2.2', body.username)).status).toBe(200);
  });

  it('[002-AC74] tries while closed are not counted and do not move the end', async () => {
    const { body } = await signUp(app);
    freezeTime();
    await wrong(5, body.username);
    pass(14 * minute);

    // 30 tries while closed: none counts for the address and none starts the 15 minutes again
    expect(new Set(await wrong(30, body.username))).toEqual(new Set([429]));
    expect(await wrong(1, uniqueName())).toEqual([401]);
    pass(minute);

    expect((await loginFrom('1.1.1.1', body.username)).status).toBe(200);
  });

  it('[002-AC62] an address written by the sender does not reset the count', async () => {
    vi.stubEnv('TRUST_PROXY', '0');
    const direct = createApp();
    const name = uniqueName();

    for (let i = 0; i < 5; i++) await loginFrom(`10.0.0.${i}`, name, 'wrong password', direct);
    expect((await loginFrom('10.0.0.9', name, 'wrong password', direct)).status).toBe(429);

    // behind one trusted proxy only the part it added counts
    for (let i = 0; i < 5; i++) await loginFrom(`10.0.0.${i}, 5.5.5.5`, name, 'wrong password');
    expect((await loginFrom('10.0.0.9, 5.5.5.5', name, 'wrong password')).status).toBe(429);
  });
});

it('[002-AC56] two very long logins are counted apart', async () => {
  const long = 'a'.repeat(300);

  expect(await wrong(5, long)).toEqual([401, 401, 401, 401, 401]);

  expect((await loginFrom('1.1.1.1', `${long}b`)).status).toBe(401);
});

it('[002-AC56] a database failure is not counted as a wrong password', async () => {
  const name = uniqueName();
  const { prisma } = await import('../src/prisma.js');
  const find = vi.spyOn(prisma.account, 'findUnique').mockRejectedValue(new Error('down'));

  for (let i = 0; i < 8; i++) expect((await login(app, name)).status).toBe(500);
  find.mockRestore();

  expect((await login(app, name)).status).toBe(401);
});

it('[002-AC63] no more than 20 new accounts an hour from one address', async () => {
  freezeTime();
  const taken = newAccount();
  await register(app, taken, '6.6.6.6');
  // a refused registration is not an account
  for (let i = 0; i < 3; i++) expect((await register(app, taken, '6.6.6.6')).status).toBe(409);
  for (let i = 0; i < 19; i++) expect((await register(app, newAccount(), '6.6.6.6')).status).toBe(201);

  const extra = await register(app, newAccount(), '6.6.6.6');
  expect([extra.status, extra.body.code]).toEqual([429, 'too_many_requests']);
  expect((await register(app, newAccount(), '7.7.7.7')).status).toBe(201);

  pass(60 * minute);
  expect((await register(app, newAccount(), '6.6.6.6')).status).toBe(201);
}, 60_000);
