import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost } = await import('./posts.js');
const { follow } = await import('./stories.js');
const { makePrivate } = await import('./strangers.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
let owner: Person;
let anna: Person;
let boris: Person;

beforeEach(async () => {
  [owner, anna, boris] = await Promise.all([newPerson(app), newPerson(app), newPerson(app)]);
  await makePrivate(owner.id);
});

const ask = (person: Person, to = owner) => person.put(`/api/profiles/${to.username}/follow`);
const takeBack = (person: Person, to = owner) => person.delete(`/api/profiles/${to.username}/follow`);
const approve = (name: string, by = owner) => by.put(`/api/follow-requests/${name}`);
const decline = (name: string, by = owner) => by.delete(`/api/follow-requests/${name}`);
const requests = async (person = owner, after = '') => (await person.get(`/api/follow-requests${after && `?after=${after}`}`)).body;
const profile = async (person: Person, of = owner) => (await person.get(`/api/profiles/${of.username}`)).body;
const setPrivate = (isPrivate: unknown, by = owner) => by.patch('/api/profiles', { name: '', bio: '', isPrivate });

// what the database has between a person and the owner
const between = async (person: Person) => {
  const where = { followerId: person.id, followedId: owner.id };
  return { waiting: await prisma.followRequest.count({ where }), follows: await prisma.follow.count({ where }) };
};

describe('[008-AC1] closing the account', () => {
  it('[008-AC2] a new account is open; closing it keeps the followers and is kept', async () => {
    expect(await profile(anna, anna)).toMatchObject({ isPrivate: false, requested: false });
    await follow(boris.id, [anna]);

    expect((await setPrivate(true, anna)).body).toMatchObject({ isPrivate: true, followers: 1 });
    expect(await profile(boris, anna)).toMatchObject({ isPrivate: true, followed: true });
  });

  it('saving the profile without this field leaves it as it was, and only yes or no is taken', async () => {
    expect((await owner.patch('/api/profiles', { name: 'New', bio: '' })).body).toMatchObject({ name: 'New', isPrivate: true });
    expect((await setPrivate('no')).status).toBe(400);
    expect((await profile(owner)).isPrivate).toBe(true);
  });
});

describe('opening the account', () => {
  it('[008-AC3] everybody who waits becomes a follower, whoever already was one stays one', async () => {
    await ask(anna);
    await ask(boris);

    expect((await setPrivate(false)).body).toMatchObject({ isPrivate: false, followers: 2 });

    expect([await between(anna), await between(boris)]).toEqual(Array(2).fill({ waiting: 0, follows: 1 }));
    expect(await requests()).toEqual({ count: 0, people: [], next: null });
  });

  it('[008-AC3] nobody is left waiting when they ask at the same moment', async () => {
    for (let i = 0; i < 5; i++) {
      await Promise.all([setPrivate(false), ask(anna), ask(boris)]);
      expect([await between(anna), await between(boris)]).toEqual(Array(2).fill({ waiting: 0, follows: 1 }));
      await setPrivate(true);
      await prisma.follow.deleteMany({ where: { followedId: owner.id } });
    }
  });
});

describe('asking to follow', () => {
  it('[008-AC4] a private account gets a request, and nobody becomes a follower', async () => {
    const { status, body } = await ask(anna);

    expect(status).toBe(200);
    expect(body).toMatchObject({ followed: false, requested: true, followers: 0 });
    expect((await profile(anna, anna)).following).toBe(0);
    expect(await between(anna)).toEqual({ waiting: 1, follows: 0 });
  });

  it('[008-AC5] taken back at the moment of the opening, it leaves neither', async () => {
    for (let i = 0; i < 5; i++) {
      await ask(anna);
      await Promise.all([setPrivate(false), takeBack(anna)]);
      expect(await between(anna)).toEqual({ waiting: 0, follows: 0 });
      await setPrivate(true);
    }
  });

  it('[008-AC4] many times, even at once, is one request', async () => {
    const answers = await Promise.all([1, 2, 3].map(() => ask(anna)));

    expect(answers.map(({ status }) => status)).toEqual([200, 200, 200]);
    expect(await between(anna)).toEqual({ waiting: 1, follows: 0 });
  });

  it('[008-AC4] a follower does not ask again', async () => {
    await follow(anna.id, [owner]);

    expect((await ask(anna)).body).toMatchObject({ followed: true, requested: false });
    expect(await between(anna)).toEqual({ waiting: 0, follows: 1 });
  });

  it('[008-AC5] the request can be taken back, and the owner no longer sees it', async () => {
    await ask(anna);

    expect((await takeBack(anna)).body).toMatchObject({ followed: false, requested: false });
    expect((await takeBack(anna)).status).toBe(200);
    expect(await requests()).toEqual({ count: 0, people: [], next: null });
    expect((await approve(anna.username)).status).toBe(404);
  });

  it('[008-AC10] taken back at the moment of the approval, it leaves neither', async () => {
    for (let i = 0; i < 5; i++) {
      await ask(anna);
      await Promise.all([approve(anna.username), takeBack(anna)]);
      expect(await between(anna)).toEqual({ waiting: 0, follows: 0 });
    }
  });

  it('[008-AC6] whoever unfollowed has to ask again', async () => {
    await follow(anna.id, [owner]);
    await takeBack(anna);

    expect((await ask(anna)).body).toMatchObject({ followed: false, requested: true });
  });
});

describe('the requests of the owner', () => {
  it('[008-AC7] they come from the newest, with who it is and how many', async () => {
    await ask(anna);
    await ask(boris);

    expect(await requests()).toEqual({
      count: 2,
      people: [
        { username: boris.username, name: expect.any(String), avatar: null },
        { username: anna.username, name: expect.any(String), avatar: null },
      ],
      next: null,
    });
  });

  it('[008-AC7] in parts of 20', async () => {
    const names = Array.from({ length: 21 }, (_, i) => `${owner.username}x${i}`);
    const people = await prisma.account.createManyAndReturn({
      data: names.map((username) => ({ username, name: '', email: `${username}@example.com`, passwordHash: '-', locale: 'en' as const, theme: 'device' as const })),
      select: { id: true },
    });
    await prisma.followRequest.createMany({ data: people.map(({ id }) => ({ followerId: id, followedId: owner.id })) });

    const first = await requests();
    const second = await requests(owner, first.next);
    expect([first.count, first.people.length, second.people.length, second.next]).toEqual([21, 20, 1, null]);
    expect(new Set([...first.people, ...second.people].map(({ username }: { username: string }) => username)).size).toBe(21);
    expect((await owner.get('/api/follow-requests?after=nothing')).status).toBe(400);
  });

  it('[008-AC8] whoever is approved is a follower at once and sees everything', async () => {
    const post = await savedPost(owner.id);
    await ask(anna);
    expect((await anna.get(`/api/posts/${post.id}`)).status).toBe(404);

    expect((await approve(anna.username)).status).toBe(204);

    expect(await profile(anna)).toMatchObject({ followed: true, requested: false, followers: 1 });
    expect((await anna.get(`/api/posts/${post.id}`)).status).toBe(200);
    expect((await requests()).count).toBe(0);
  });

  it('[008-AC8] [008-AC10] approving twice at once makes one follower; without a request there is nobody to approve', async () => {
    await ask(anna);
    const statuses = (await Promise.all([approve(anna.username), approve(anna.username)])).map(({ status }) => status);

    expect(statuses.sort()).toEqual([204, 404]);
    expect(await between(anna)).toEqual({ waiting: 0, follows: 1 });
    expect((await approve(boris.username)).status).toBe(404);
    expect(await between(boris)).toEqual({ waiting: 0, follows: 0 });
  });

  it('[008-AC9] whoever is declined is not told and may ask again', async () => {
    await ask(anna);

    expect((await decline(anna.username)).status).toBe(204);
    expect((await decline(anna.username)).status).toBe(204);

    expect(await profile(anna)).toMatchObject({ followed: false, requested: false, followers: 0 });
    expect((await ask(anna)).body.requested).toBe(true);
  });
});

it('[008-AC11] the owner takes a follower away, who then sees nothing and has to ask', async () => {
  const post = await savedPost(owner.id);
  await follow(anna.id, [owner]);

  const remove = () => owner.delete(`/api/followers/${anna.username}`);
  expect((await remove()).status).toBe(204);
  expect((await remove()).status).toBe(204);

  expect(await profile(anna)).toMatchObject({ followed: false, requested: false, followers: 0 });
  expect((await anna.get(`/api/posts/${post.id}`)).status).toBe(404);
  expect((await ask(anna)).body.requested).toBe(true);
});

it('[008-AC11] an open account can take a follower away too, and only its own', async () => {
  await follow(boris.id, [anna, owner]);

  expect((await anna.delete(`/api/followers/${boris.username}`)).status).toBe(204);

  expect(await profile(boris, anna)).toMatchObject({ followed: false, followers: 0 });
  expect((await profile(boris)).followed).toBe(true);
});

it('[008-AC18] search and recommendations show private people, but not those already asked', async () => {
  expect((await anna.get(`/api/search?text=${owner.username}`)).body.people).toMatchObject([{ username: owner.username }]);

  // more popular than anybody whom other tests made
  const [most] = await prisma.follow.groupBy({ by: 'followedId', _count: true, orderBy: { _count: { followedId: 'desc' } }, take: 1 });
  const fans = await prisma.account.createManyAndReturn({
    data: Array.from({ length: (most?._count ?? 0) + 500 }, (_, i) => {
      const username = `${owner.username}f${i}`;
      return { username, name: '', email: `${username}@example.com`, passwordHash: '-', locale: 'en' as const, theme: 'device' as const };
    }),
    select: { id: true },
  });
  await prisma.follow.createMany({ data: fans.map(({ id }) => ({ followerId: id, followedId: owner.id })) });

  const offered = async () => (await anna.get('/api/recommendations')).body.people.map(({ username }: { username: string }) => username);
  expect(await offered()).toContain(owner.username);
  await ask(anna);
  expect(await offered()).not.toContain(owner.username);

  await prisma.account.deleteMany({ where: { id: { in: fans.map(({ id }) => id) } } });
});

describe('[008-AC19] the requests of somebody else', () => {
  it('nobody else sees, approves or declines them', async () => {
    await ask(anna);

    for (const person of [anna, boris]) {
      expect(await requests(person)).toEqual({ count: 0, people: [], next: null });
      expect((await approve(anna.username, person)).status).toBe(404);
      expect((await decline(anna.username, person)).status).toBe(204);
    }
    // an owner named in the request changes nothing
    await boris.put(`/api/follow-requests/${anna.username}?owner=${owner.username}`, { followedId: owner.id });
    expect(await between(anna)).toEqual({ waiting: 1, follows: 0 });
  });

  it('nobody closes or opens the account of somebody else', async () => {
    await boris.patch('/api/profiles', { name: '', bio: '', isPrivate: false, id: owner.id, username: owner.username });
    expect((await profile(owner)).isPrivate).toBe(true);
  });

  it('without login there is nothing', async () => {
    const { default: request } = await import('supertest');
    expect((await request(app).get('/api/follow-requests')).status).toBe(401);
    expect((await request(app).put(`/api/follow-requests/${anna.username}`)).status).toBe(401);
    expect((await request(app).delete(`/api/follow-requests/${anna.username}`)).status).toBe(401);
    expect((await request(app).delete(`/api/followers/${anna.username}`)).status).toBe(401);
  });
});

it('[008-AC4] the database itself refuses a second request and asking oneself', async () => {
  const data = { followerId: anna.id, followedId: owner.id };
  await prisma.followRequest.create({ data });

  await expect(prisma.followRequest.create({ data })).rejects.toThrow();
  await expect(prisma.followRequest.create({ data: { followerId: anna.id, followedId: anna.id } })).rejects.toThrow();
});
