import request from 'supertest';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { signUp, uniqueName } from './helpers.js';
import { startStorage } from './storage.js';

// links are signed for this storage
await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');

const app = createApp();
const recommendations = (cookie: string) => request(app).get('/api/recommendations').set('Cookie', cookie);
const names = (res: { body: { people: { username: string }[] } }) => res.body.people.map(({ username }) => username);

// The test database keeps the accounts of other tests. These people are more popular than all of them.
let made: string[] = [];
let most = 0;

async function addAccounts(count: number, createdAt = new Date()) {
  const people = await prisma.account.createManyAndReturn({
    data: Array.from({ length: count }, () => {
      const username = uniqueName();
      return { username, name: `Name of ${username}`, email: `${username}@example.com`, passwordHash: '-', locale: 'en' as const, theme: 'device' as const, createdAt };
    }),
    select: { id: true, username: true },
  });
  made.push(...people.map(({ id }) => id));
  return people;
}

let fans: { id: string }[] = [];

// a person with this many followers more than anybody else
async function popular(more: number, createdAt?: Date) {
  const [person] = await addAccounts(1, createdAt);
  await prisma.follow.createMany({ data: fans.slice(0, most + more).map(({ id }) => ({ followerId: id, followedId: person!.id })) });
  return person!;
}

beforeEach(async () => {
  const [top] = await prisma.account.findMany({
    orderBy: { followers: { _count: 'desc' } },
    take: 1,
    select: { _count: { select: { followers: true } } },
  });
  most = top?._count.followers ?? 0;
  fans = await addAccounts(most + 9);
});

afterEach(async () => {
  await prisma.account.deleteMany({ where: { id: { in: made } } });
  made = [];
});

it('[019-AC1] five people: more followers first, among equal ones the newer account', async () => {
  const { cookie } = await signUp(app);
  const third = await popular(3, new Date('2026-01-01'));
  const sixth = await popular(1);
  const second = await popular(3, new Date('2026-02-01'));
  const first = await popular(5);
  const fourth = await popular(2, new Date('2026-02-01'));
  const fifth = await popular(2, new Date('2026-01-01'));

  const shown = names(await recommendations(cookie));

  expect(shown).toEqual([first, second, third, fourth, fifth].map(({ username }) => username));
  expect(shown).not.toContain(sixth.username);
});

it('[019-AC2] neither I nor the people I follow are in the list, others are', async () => {
  const me = await signUp(app);
  const { id } = await prisma.account.findUniqueOrThrow({ where: { username: me.body.username }, select: { id: true } });
  // I am the most popular one myself
  await prisma.follow.createMany({ data: fans.map((fan) => ({ followerId: fan.id, followedId: id })) });
  const followed = await popular(5);
  const other = await popular(4);
  const read = async () => names(await recommendations(me.cookie));
  expect((await read()).slice(0, 2)).toEqual([followed.username, other.username]);

  await prisma.follow.create({ data: { followerId: id, followedId: followed.id } });

  const shown = await read();
  expect(shown[0]).toBe(other.username);
  expect(shown).not.toContain(followed.username);
  expect(shown).not.toContain(me.body.username);
  await prisma.follow.deleteMany({ where: { followedId: id } });
});

it('[019-AC7] the answer has the name, the username and a link to the avatar, nothing else', async () => {
  const { cookie } = await signUp(app);
  const withPhoto = await popular(5);
  const without = await popular(4);
  await prisma.account.update({ where: { id: withPhoto.id }, data: { avatarKey: 'the-key-of-a-file' } });

  const res = await recommendations(cookie);

  expect(res.status).toBe(200);
  expect(Object.keys(res.body)).toEqual(['people']);
  expect(res.body.people.slice(0, 2)).toEqual([
    { username: withPhoto.username, name: `Name of ${withPhoto.username}`, avatar: expect.stringMatching(/^http.+the-key-of-a-file\?.*X-Amz-Expires=900/) },
    { username: without.username, name: `Name of ${without.username}`, avatar: null },
  ]);
});

it('[019-AC7] a guest has to log in', async () => {
  const res = await recommendations('');

  expect([res.status, res.body.code]).toEqual([401, 'login_required']);
});
