import request from 'supertest';
import { expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/prisma.js';
import { signUp, uniqueName } from './helpers.js';

const app = createApp();

const read = (cookie: string, username: string) => request(app).get(`/api/profiles/${username}`).set('Cookie', cookie);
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

const list = (cookie: string, username: string, side: 'followers' | 'following', after = '') =>
  request(app).get(`/api/profiles/${username}/${side}`).query(after ? { after } : {}).set('Cookie', cookie);

it('[004-AC11] the lists show followers and following, the newest first', async () => {
  const me = await signUp(app);
  const other = await signUp(app);
  const third = await signUp(app);
  await follow(me.cookie, other.body.username);
  await follow(third.cookie, other.body.username);

  expect((await list(me.cookie, other.body.username, 'followers')).body).toEqual({
    people: [
      { username: third.body.username, name: '', avatar: null },
      { username: me.body.username, name: '', avatar: null },
    ],
    next: null,
  });
  expect((await list(other.cookie, me.body.username, 'following')).body).toEqual({
    people: [{ username: other.body.username, name: '', avatar: null }],
    next: null,
  });
});

it('[004-AC11] a long list comes in parts of 20, nobody twice', async () => {
  const { body, cookie } = await signUp(app);
  const followedId = await idOf(body.username);
  const people = await prisma.account.createManyAndReturn({
    data: Array.from({ length: 21 }, () => {
      const username = uniqueName();
      return { username, email: `${username}@example.com`, passwordHash: '-', locale: 'en' as const, theme: 'device' as const };
    }),
    select: { id: true },
  });
  await prisma.follow.createMany({ data: people.map(({ id }) => ({ followerId: id, followedId })) });

  const first = await list(cookie, body.username, 'followers');
  const second = await list(cookie, body.username, 'followers', first.body.next);

  expect(first.body.people).toHaveLength(20);
  expect(second.body.people).toHaveLength(1);
  expect(second.body.next).toBeNull();
  const names = [...first.body.people, ...second.body.people].map((person: { username: string }) => person.username);
  expect(new Set(names).size).toBe(21);
});

it('[004-AC11] the lists refuse an unknown person, a wrong place and a guest', async () => {
  const { body, cookie } = await signUp(app);

  expect((await list(cookie, uniqueName(), 'followers')).status).toBe(404);
  expect((await list(cookie, body.username, 'following', 'wrong')).status).toBe(400);
  expect((await list('', body.username, 'followers')).status).toBe(401);
});