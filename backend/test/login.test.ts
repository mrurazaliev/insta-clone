import argon2 from 'argon2';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/prisma.js';
import { getAccount, login, logout, password, setCookie, signUp, uniqueName } from './helpers.js';

const app = createApp();
const cookieOf = (res: { headers: Record<string, unknown> }) => setCookie(res, 'session').pair;

describe('[002-AC6] a guest gets nothing but registration, login and the health check', () => {
  it.each([
    ['get', '/api/account'],
    ['patch', '/api/account'],
    ['post', '/api/auth/logout'],
    ['get', '/api/anything'],
    ['post', '/api/posts'],
  ] as const)('%s %s asks to log in', async (method, path) => {
    const res = await request(app)[method](path);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ code: 'login_required', message: 'Login required' });
  });

  it('answers the three open addresses', async () => {
    expect((await request(app).get('/api/health')).status).toBe(200);
    expect((await login(app, 'nobody', 'x')).body.code).toBe('wrong_credentials');
    expect((await request(app).post('/api/auth/register').send({})).status).toBe(400);
  });
});

describe('login', () => {
  it('[002-AC21] by email and by username', async () => {
    const { body } = await signUp(app);

    for (const name of [body.email, body.username]) {
      const res = await login(app, name);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ username: body.username, locale: 'en', theme: 'device' });
      expect((await getAccount(app, cookieOf(res))).status).toBe(200);
    }
  });

  it('[002-AC22] ignores letter size and edge spaces of the name, not of the password', async () => {
    const { body } = await signUp(app, { password: 'Secret Pass' });

    for (const name of [`  ${body.email.toUpperCase()} `, ` ${body.username.toUpperCase()}  `]) {
      expect((await login(app, name, 'Secret Pass')).status).toBe(200);
    }
    expect((await login(app, body.username, 'secret pass')).status).toBe(401);
  });

  it('[002-AC23] a wrong password and an unknown account get the same answer', async () => {
    const { body } = await signUp(app);

    const wrong = await login(app, body.username, 'not the password');
    const unknown = await login(app, uniqueName(), password);

    expect([wrong.status, wrong.body]).toEqual([401, { code: 'wrong_credentials', message: 'Wrong login or password' }]);
    expect([unknown.status, unknown.body]).toEqual([wrong.status, wrong.body]);
    expect(setCookie(wrong, 'session').line).toBe('');
  });

  it('[002-AC23] a login or password longer than any real one is just wrong', async () => {
    const long = [await login(app, 'a'.repeat(255)), await login(app, uniqueName(), 'a'.repeat(1025))];

    for (const res of long) expect([res.status, res.body.code]).toEqual([401, 'wrong_credentials']);
  });

  it('[002-AC70] an unknown account costs the same password check', async () => {
    const verify = vi.spyOn(argon2, 'verify');

    await login(app, uniqueName());

    expect(verify).toHaveBeenCalledTimes(1);
    expect(verify.mock.calls[0]![0]).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    verify.mockRestore();
  });
});

describe('logout', () => {
  it('[002-AC28] ends the session on this device', async () => {
    const { body, cookie } = await signUp(app);

    const res = await logout(app, cookie);

    expect(res.status).toBe(204);
    expect(setCookie(res, 'session').line).toContain('Expires=Thu, 01 Jan 1970');
    expect(await prisma.session.count({ where: { account: { username: body.username } } })).toBe(0);
  });

  it('[002-AC29] an ended session asks to log in', async () => {
    const { cookie } = await signUp(app);
    await logout(app, cookie);

    expect((await getAccount(app, cookie)).body.code).toBe('login_required');
    expect((await logout(app, cookie)).body.code).toBe('login_required');
  });

  it('[002-AC30] leaves the other devices logged in', async () => {
    const { body, cookie } = await signUp(app);
    const second = cookieOf(await login(app, body.username));

    await logout(app, cookie);

    expect((await getAccount(app, second)).status).toBe(200);
  });
});
