import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { getAccount, signUp } from './helpers.js';

const key = 'the-key-of-the-site';
const app = createApp();

beforeEach(() => {
  vi.stubEnv('SITE_KEY', key);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

// a new account, made while the server still answers everybody
async function newSession() {
  vi.stubEnv('SITE_KEY', '');
  const { cookie } = await signUp(app);
  vi.stubEnv('SITE_KEY', key);
  return cookie;
}

const refusal = { code: 'forbidden', message: 'Forbidden' };

describe('[003-AC23] a request that did not come through the site is refused', () => {
  it.each([
    ['no key', {}],
    ['an empty key', { 'X-Site-Key': '' }],
    ['a wrong key', { 'X-Site-Key': 'the-key-of-the-sitE' }],
    ['a longer key', { 'X-Site-Key': `${key}!` }],
  ])('with %s, even with a good session', async (_name, headers) => {
    const cookie = await newSession();
    const sent = { Cookie: cookie, ...headers } as Record<string, string>;

    const answers = [
      await request(app).get('/api/account').set(sent),
      await request(app).patch('/api/account').set(sent).send({ theme: 'dark' }),
      await request(app).post('/api/auth/logout').set(sent),
      await request(app).get('/api/anything').set(sent),
    ];

    for (const res of answers) expect([res.status, res.body]).toEqual([403, refusal]);
    // still logged in, and the theme is the same
    const account = await getAccount(app, cookie).set('X-Site-Key', key);
    expect([account.status, account.body.theme]).toEqual([200, 'device']);
  });

  it('before its body is read', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"login":');

    expect([res.status, res.body]).toEqual([403, refusal]);
  });

  it('but the site itself is answered', async () => {
    const res = await request(app).get('/api/account').set('X-Site-Key', key);

    expect(res.body.code).toBe('login_required');
  });
});

it('[003-AC24] the health check is the only thing open without the key', async () => {
  const res = await request(app).get('/api/health');

  expect([res.status, res.body]).toEqual([200, { ok: true }]);
  expect((await request(app).post('/api/health')).status).toBe(403);
  expect((await request(app).get('/api/health/more')).status).toBe(403);
});
