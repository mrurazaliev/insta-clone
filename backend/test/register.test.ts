import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/prisma.js';
import { reservedUsernames } from '../src/validation/reservedUsernames.js';
import { badEmails, badPasswords, badUsernames, goodEmails, goodPasswords, goodUsernames } from './fieldValues.js';
import { newAccount, password, register, uniqueName } from './helpers.js';

// more than 20 accounts are made here, so each comes from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

const row = (username: string) =>
  prisma.account.findUnique({ where: { username }, select: { email: true, username: true, passwordHash: true, locale: true, theme: true } });

it('[002-AC11] good values create an account', async () => {
  const body = newAccount();

  const res = await register(app, body);

  expect(res.status).toBe(201);
  expect(res.body).toEqual({ username: body.username, locale: 'en', theme: 'device' });
  expect(await row(body.username)).not.toBeNull();
});

describe('[002-AC14] a request that skips the form is checked too', () => {
  const bad = [
    ...badEmails.map((email) => ({ email })),
    ...badUsernames.map((username) => ({ username })),
    ...badPasswords.map((value) => ({ password: value })),
    { email: 5 },
    { password: undefined },
    { locale: 'de' },
    { theme: 'pink' },
  ];

  it.each(bad)('refuses %j', async (changes) => {
    const body = newAccount(changes);

    const res = await register(app, body);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('bad_request');
    if (typeof body.username === 'string') expect(await row(body.username.trim().toLowerCase())).toBeNull();
  });

  it('refuses a request without a body', async () => {
    expect((await request(app).post('/api/auth/register')).status).toBe(400);
  });

  // every good value of the list is accepted, so the refusals above mean something
  it.each([...goodEmails.map((email) => ({ email })), ...goodPasswords.map((value) => ({ password: value }))])(
    'accepts %j',
    async (changes) => {
      // a used address from the list is made new
      const values = 'email' in changes ? { email: ` ${uniqueName()}.${changes.email.trim()}` } : changes;

      expect((await register(app, newAccount(values))).status).toBe(201);
    },
  );

  it.each(goodUsernames)('accepts the username %j', async (username) => {
    await prisma.account.deleteMany({ where: { username: username.trim().toLowerCase() } });

    expect((await register(app, newAccount({ username }))).status).toBe(201);
  });
});

describe('taken email and username', () => {
  it('[002-AC15] an email is taken whatever the letter size', async () => {
    const first = newAccount();
    await register(app, first);

    const res = await register(app, newAccount({ email: first.email.toUpperCase() }));

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ code: 'taken', message: 'Already taken', fields: ['email'] });
  });

  it('[002-AC16] a username is taken whatever the letter size', async () => {
    const first = newAccount();
    await register(app, first);

    const res = await register(app, newAccount({ username: first.username.toUpperCase() }));

    expect(res.status).toBe(409);
    expect(res.body.fields).toEqual(['username']);
  });

  it.each(reservedUsernames.filter((name) => /^[a-z0-9._]+$/.test(name)))('[002-AC16] the site address %s is taken', async (username) => {
    const res = await register(app, newAccount({ username }));

    expect(res.status).toBe(409);
    expect(res.body.fields).toEqual(['username']);
  });

  it('[002-AC16] the list is the one of the spec', () => {
    expect([...reservedUsernames].sort()).toEqual(
      'search explore reels messages notifications profile login register api _next p reel stories highlights archive instants settings reset icon.svg favicon.ico robots.txt sitemap.xml'
        .split(' ')
        .sort(),
    );
  });

  it('[002-AC17] both are named at once', async () => {
    const first = newAccount();
    await register(app, first);

    const res = await register(app, newAccount({ email: first.email, username: first.username }));

    expect(res.status).toBe(409);
    expect(res.body.fields).toEqual(['email', 'username']);
  });

  it.each(['email', 'username'] as const)('[002-AC18] two registrations at once with one %s make one account', async (field) => {
    const first = newAccount();
    const second = newAccount({ [field]: first[field] });

    const results = await Promise.all([register(app, first), register(app, second)]);

    expect(results.map((res) => res.status).sort()).toEqual([201, 409]);
    expect(results.find((res) => res.status === 409)?.body.fields).toEqual([field]);
  });
});

it('[002-AC19] email and username are saved in small letters without edge spaces', async () => {
  const name = uniqueName();

  await register(app, newAccount({ email: `  ${name.toUpperCase()}@Example.COM `, username: `  ${name.toUpperCase()} ` }));

  expect(await row(name)).toMatchObject({ email: `${name}@example.com`, username: name });
});

it('[002-AC20] the language and theme of the guest move to the account', async () => {
  const body = newAccount({ locale: 'ru', theme: 'dark' });

  await register(app, body);

  expect(await row(body.username)).toMatchObject({ locale: 'ru', theme: 'dark' });
});

it('[002-AC75] a password is kept as a slow salted hash', async () => {
  const first = newAccount();
  const second = newAccount();
  await register(app, first);
  await register(app, second);

  const [a, b] = [await row(first.username), await row(second.username)];

  expect(a?.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
  expect(a?.passwordHash).not.toContain(password);
  expect(a?.passwordHash).not.toBe(b?.passwordHash);
});
