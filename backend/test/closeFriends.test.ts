import request from 'supertest';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost } = await import('./posts.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Person;
// boris and vera follow anna, gleb does not
let boris: Person;
let vera: Person;
let gleb: Person;

const follow = (who: Person, whom: Person) => who.put(`/api/profiles/${whom.username}/follow`);
const add = (friend: Person, owner = anna) => owner.put(`/api/close-friends/${friend.username}`);
const takeOut = (friend: Person, owner = anna) => owner.delete(`/api/close-friends/${friend.username}`);
const list = async (person = anna, after = '') =>
  (await person.get(`/api/close-friends${after && `?after=${after}`}`)).body as {
    people: { username: string; close: boolean }[];
    next: string | null;
  };
const close = async (person = anna) => (await list(person)).people.filter((one) => one.close).map(({ username }) => username);

beforeEach(async () => {
  [anna, boris, vera, gleb] = await Promise.all([newPerson(app), newPerson(app), newPerson(app), newPerson(app)]);
  await follow(boris, anna);
  await follow(vera, anna);
  await follow(anna, gleb);
});

it('[015-AC1] a follower is added and taken out, a repeat changes nothing', async () => {
  expect(await list()).toEqual({
    people: [
      { username: vera.username, name: '', avatar: null, close: false },
      { username: boris.username, name: '', avatar: null, close: false },
    ],
    next: null,
  });

  const added = await Promise.all([add(boris), add(boris), add(boris)]);
  expect(added.map(({ status }) => status)).toEqual([204, 204, 204]);
  expect(await close()).toEqual([boris.username]);

  expect((await takeOut(boris)).status).toBe(204);
  expect((await takeOut(boris)).status).toBe(204);
  expect(await close()).toEqual([]);
});

it('[015-AC1] a long list comes in parts of 20', async () => {
  const people = await Promise.all(Array.from({ length: 19 }, () => newPerson(app)));
  await prisma.follow.createMany({ data: people.map(({ id }) => ({ followerId: id, followedId: anna.id })) });

  const first = await list();
  const second = await list(anna, first.next!);

  expect([first.people.length, second.people.length, second.next]).toEqual([20, 1, null]);
  expect(new Set([...first.people, ...second.people].map(({ username }) => username)).size).toBe(21);
});

it('[015-AC2] only followers can be added', async () => {
  for (const username of [gleb.username, anna.username, 'nobody.is.here', '%00']) {
    const res = await anna.put(`/api/close-friends/${username}`);
    expect(res.status, username).toBe(username === '%00' ? 400 : 404);
  }
  expect(await prisma.closeFriend.count({ where: { ownerId: anna.id } })).toBe(0);
});

it('[015-AC2] whoever unfollows leaves the list, and following again does not bring them back', async () => {
  await add(boris);
  await boris.delete(`/api/profiles/${anna.username}/follow`);
  expect(await prisma.closeFriend.count({ where: { ownerId: anna.id } })).toBe(0);

  await follow(boris, anna);
  expect(await close()).toEqual([]);
});

it('[015-AC3] nobody learns of the list', async () => {
  await savedPost(anna.id);
  const read = async () => {
    const answers = [];
    for (const person of [boris, vera]) {
      for (const path of [`profiles/${anna.username}`, `profiles/${anna.username}/following`, 'feed', 'close-friends', 'instants']) {
        const { body } = await person.get(`/api/${path}`);
        answers.push(JSON.stringify(body).replace(/X-Amz-[^&"]*/g, ''));
      }
    }
    return answers;
  };
  const before = await read();

  await add(boris);

  expect(await read()).toEqual(before);
});

it('[015-AC14] a guest is refused, a wrong place too, and there are no ids of accounts', async () => {
  const path = `/api/close-friends/${boris.username}`;
  for (const res of [await request(app).get('/api/close-friends'), await request(app).put(path), await request(app).delete(path)]) {
    expect([res.status, res.body.code]).toEqual([401, 'login_required']);
  }
  expect((await anna.get('/api/close-friends?after=anything')).status).toBe(400);
  const { text } = await anna.get('/api/close-friends');
  for (const { id } of [anna, boris, vera]) expect(text).not.toContain(id);
});
