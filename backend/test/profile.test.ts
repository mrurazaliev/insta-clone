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
    expect(Object.keys(answer.body).sort()).toEqual(['bio', 'followed', 'followers', 'following', 'mine', 'name', 'username']);
  }
});
it('[004-AC1] my own profile opens without a username, only after login', async () => {
  const { body, cookie } = await signUp(app);

  const res = await request(app).get('/api/profiles').set('Cookie', cookie);

  expect(res.body).toMatchObject({ username: body.username, name: '', bio: '' });
  expect((await request(app).get('/api/profiles')).status).toBe(401);
});
const follow = (cookie: string, username: string) => request(app).put(`/api/profiles/${username}/follow`).set('Cookie', cookie);
const unfollow = (cookie: string, username: string) => request(app).delete(`/api/profiles/${username}/follow`).set('Cookie', cookie);
const idOf = async (username: string) => (await prisma.account.findUniqueOrThrow({ where: { username }, select: { id: true } })).id;

it('[004-AC9] following and unfollowing change the numbers of both people', async () => {
  const me = await signUp(app);
  const other = await signUp(app);

  const followed = await follow(me.cookie, other.body.username);
  expect(followed.body).toMatchObject({ username: other.body.username, followers: 1, following: 0, followed: true, mine: false });
  expect((await read(me.cookie, me.body.username)).body).toMatchObject({ followers: 0, following: 1, followed: false, mine: true });
  // the other person does not follow back
  expect((await read(other.cookie, me.body.username)).body.followed).toBe(false);

  const unfollowed = await unfollow(me.cookie, other.body.username);
  expect(unfollowed.body).toMatchObject({ followers: 0, followed: false });
});

it('[004-AC10] following twice, even at once, counts once', async () => {
  const me = await signUp(app);
  const other = await signUp(app);

  const answers = await Promise.all([1, 2, 3].map(() => follow(me.cookie, other.body.username)));

  expect(answers.map((answer) => answer.status)).toEqual([200, 200, 200]);
  expect((await read(me.cookie, other.body.username)).body.followers).toBe(1);
});

it('[004-AC10] nobody follows themselves or an unknown person', async () => {
  const { body, cookie } = await signUp(app);

  expect((await follow(cookie, body.username)).status).toBe(400);
  expect((await follow(cookie, uniqueName())).status).toBe(404);
  expect((await unfollow(cookie, uniqueName())).status).toBe(404);
  expect((await read(cookie, body.username)).body).toMatchObject({ followers: 0, following: 0 });
});

it('[004-AC10] the database itself refuses a second follow and following oneself', async () => {
  const me = await idOf((await signUp(app)).body.username);
  const other = await idOf((await signUp(app)).body.username);
  await prisma.follow.create({ data: { followerId: me, followedId: other } });

  await expect(prisma.follow.create({ data: { followerId: me, followedId: other } })).rejects.toThrow();
  await expect(prisma.follow.create({ data: { followerId: me, followedId: me } })).rejects.toThrow();
});

it('[004-AC13] following is closed without login', async () => {
  const { body } = await signUp(app);

  expect((await follow('', body.username)).status).toBe(401);
  expect((await unfollow('', body.username)).status).toBe(401);
});