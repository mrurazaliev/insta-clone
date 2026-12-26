import request from 'supertest';
import { expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/prisma.js';
import { signUp, uniqueName } from './helpers.js';

const app = createApp();

const read = (cookie: string, username: string) => request(app).get(`/api/profiles/${username}`).set('Cookie', cookie);
const save = (cookie: string, body: object) => request(app).patch('/api/profiles').set('Cookie', cookie).send(body);

it('[004-AC1] a new account has a profile without name and bio', async () => {
  const { body, cookie } = await signUp(app);

  const res = await read(cookie, body.username);

  expect(res.status).toBe(200);
  expect(res.body).toMatchObject({ username: body.username, name: '', bio: '' });
});

it('[004-AC2] the profile of another person opens, capital letters do not matter', async () => {
  const me = await signUp(app);
  const other = await signUp(app);

  const res = await read(me.cookie, other.body.username.toUpperCase());

  expect(res.body.username).toBe(other.body.username);
});

it('[004-AC3] an unknown username is not found', async () => {
  const { cookie } = await signUp(app);

  const res = await read(cookie, uniqueName());

  expect(res.status).toBe(404);
  expect(res.body.code).toBe('not_found');
  expect((await read(cookie, '%00')).status).toBe(400);
});

it('[004-AC5] the new name and bio are saved and others see them', async () => {
  const me = await signUp(app);
  const other = await signUp(app);
  const profile = { username: me.body.username, name: 'Anna', bio: 'Hello\nworld' };

  const res = await save(me.cookie, { name: ' Anna ', bio: 'Hello\nworld' });

  expect(res.body).toMatchObject(profile);
  expect((await read(other.cookie, me.body.username)).body).toMatchObject(profile);
});

it('[004-AC6] a name up to 64 and a bio up to 150 characters are accepted, longer ones change nothing', async () => {
  const { body, cookie } = await signUp(app);
  const longest = { name: 'a'.repeat(64), bio: 'b'.repeat(150) };
  expect((await save(cookie, longest)).status).toBe(200);

  const wrong = [{}, { ...longest, name: 'a'.repeat(65) }, { ...longest, bio: 'b'.repeat(151) }, { ...longest, bio: 'a\0b' }];
  for (const change of wrong) {
    expect((await save(cookie, change)).status).toBe(400);
  }
  expect((await read(cookie, body.username)).body).toMatchObject({ username: body.username, ...longest });
});

it('[004-AC7] another account named in the request stays as it was', async () => {
  const me = await signUp(app);
  const other = await signUp(app);
  const { id } = await prisma.account.findUniqueOrThrow({ where: { username: other.body.username }, select: { id: true } });

  const res = await save(me.cookie, { name: 'Anna', bio: '', id, accountId: id, username: other.body.username });

  expect(res.body).toMatchObject({ username: me.body.username, name: 'Anna', bio: '' });
  expect((await read(me.cookie, other.body.username)).body.name).toBe('');
});

it('[004-AC13] profiles are closed without login', async () => {
  const { body } = await signUp(app);

  expect((await read('', body.username)).status).toBe(401);
  expect((await save('', { name: 'Anna', bio: '' })).status).toBe(401);
});

it('[004-AC14] an answer has no email and no service fields', async () => {
  const me = await signUp(app);
  const other = await signUp(app);
  const answers = [await read(me.cookie, other.body.username), await save(me.cookie, { name: 'Anna', bio: '' })];

  for (const answer of answers) {
    expect(Object.keys(answer.body).sort()).toEqual(['avatar', 'bio', 'followed', 'followers', 'following', 'hasStories', 'isPrivate', 'mine', 'name', 'posts', 'requested', 'username', 'website']);
  }
});
it('[004-AC1] my own profile opens without a username, only after login', async () => {
  const { body, cookie } = await signUp(app);

  const res = await request(app).get('/api/profiles').set('Cookie', cookie);

  expect(res.body).toMatchObject({ username: body.username, name: '', bio: '' });
  expect((await request(app).get('/api/profiles')).status).toBe(401);
});
