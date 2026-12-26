import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { signUp } from './helpers.js';

const app = createApp();

const save = (cookie: string, body: object) => request(app).patch('/api/profiles').set('Cookie', cookie).send(body);
const read = (cookie: string, username: string) => request(app).get(`/api/profiles/${username}`).set('Cookie', cookie);

it('[035-AC15] a new account has no website', async () => {
  const { cookie, body } = await signUp(app);

  expect((await read(cookie, body.username)).body.website).toBe('');
});

it('[035-AC15] others see the website, also of a private account', async () => {
  const [me, other] = [await signUp(app), await signUp(app)];
  await save(me.cookie, { website: 'https://example.com/anna', isPrivate: true });

  expect((await read(other.cookie, me.body.username)).body.website).toBe('https://example.com/anna');
});

describe('[035-AC16] the server checks the website itself', () => {
  it.each([
    [' example.com ', 'https://example.com'],
    ['http://example.com/a?b=c', 'http://example.com/a?b=c'],
    ['example.com:8080', 'https://example.com:8080'],
    ['сайт.рф', 'https://сайт.рф'],
    ['  ', ''],
  ])('"%s" is kept as "%s"', async (website, kept) => {
    const { cookie } = await signUp(app);

    const res = await save(cookie, { website });

    expect([res.status, res.body.website]).toEqual([200, kept]);
  });

  it.each([
    'javascript:alert(1)',
    'javascript://example.com/%0aalert(1)',
    'data:text/html,hi',
    'ftp://example.com',
    'https://anna:secret@example.com',
    'just words',
    'anna',
    'https://',
    `example.com/${'a'.repeat(200)}`,
    5,
  ])('%s changes nothing', async (website) => {
    const { cookie, body } = await signUp(app);
    await save(cookie, { name: 'Anna', website: 'example.com' });

    const res = await save(cookie, { name: 'Boris', website });

    expect([res.status, res.body.code]).toEqual([400, 'bad_request']);
    expect((await read(cookie, body.username)).body).toMatchObject({ name: 'Anna', website: 'https://example.com' });
  });
});

it('[035-AC11] one part of the profile is saved, the rest stays', async () => {
  const { cookie } = await signUp(app);
  await save(cookie, { name: 'Anna', bio: 'about me', website: 'example.com' });

  const res = await save(cookie, { isPrivate: true });

  expect(res.body).toMatchObject({ name: 'Anna', bio: 'about me', website: 'https://example.com', isPrivate: true });
  expect((await save(cookie, {})).status).toBe(400);
});
