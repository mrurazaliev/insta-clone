import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { uniqueAddress } from './helpers.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost } = await import('./posts.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
let anna: Person;
let boris: Person;
let vera: Person;

beforeEach(async () => {
  [anna, boris, vera] = await Promise.all([newPerson(app), newPerson(app), newPerson(app)]);
});

const like = (person: Person, id: string) => person.put(`/api/posts/${id}/like`);
const unlike = (person: Person, id: string) => person.delete(`/api/posts/${id}/like`);
const rowsOf = (postId: string) => prisma.postLike.findMany({ where: { postId } });

describe('a like', () => {
  it('[006-AC1] is set and taken back, and stays so when the post is read again', async () => {
    const { id } = await savedPost(anna.id);

    const set = await like(boris, id);
    expect([set.status, set.body]).toEqual([200, { likes: 1, liked: true }]);
    expect((await boris.get(`/api/posts/${id}`)).body).toMatchObject({ likes: 1, liked: true });

    const back = await unlike(boris, id);
    expect([back.status, back.body]).toEqual([200, { likes: 0, liked: false }]);
    expect((await boris.get(`/api/posts/${id}`)).body).toMatchObject({ likes: 0, liked: false });
  });

  it('[006-AC1] can be given to one\'s own post', async () => {
    const { id } = await savedPost(anna.id);

    expect((await like(anna, id)).body).toEqual({ likes: 1, liked: true });
  });

  it('[006-AC2] is one, in a row or at once', async () => {
    const { id } = await savedPost(anna.id);

    const answers = await Promise.all(Array.from({ length: 10 }, () => like(boris, id)));
    const [first] = await rowsOf(id);
    const again = await like(boris, id);

    expect(answers.map((res) => res.status)).toEqual(Array(10).fill(200));
    expect(again.body).toEqual({ likes: 1, liked: true });
    expect(await rowsOf(id)).toEqual([first]);
  });

  it('[006-AC2] is taken back without an error when there is none, and only one\'s own', async () => {
    const { id } = await savedPost(anna.id);
    await like(vera, id);

    const answers = await Promise.all(Array.from({ length: 5 }, () => unlike(boris, id)));

    expect(answers.map((res) => [res.status, res.body])).toEqual(Array(5).fill([200, { likes: 1, liked: false }]));
    expect((await rowsOf(id)).map(({ accountId }) => accountId)).toEqual([vera.id]);
  });
});

it('[006-AC3] a post says how many likes and comments it has and whether the viewer likes it, but not who does', async () => {
  const { id } = await savedPost(anna.id);
  await like(boris, id);
  await like(vera, id);
  await prisma.postComment.create({ data: { postId: id, authorId: boris.id, requestId: randomUUID(), text: 'a comment' } });

  for (const [person, liked] of [[boris, true], [anna, false]] as const) {
    const page = await person.get(`/api/posts/${id}`);
    const inFeed = (await person.get('/api/feed')).body.posts.find((post: { id: string }) => post.id === id);
    expect(page.body).toMatchObject({ likes: 2, liked, comments: 1 });
    if (person === anna) expect(inFeed).toMatchObject({ likes: 2, liked, comments: 1 });
    expect(page.text).not.toContain(vera.username);
    expect(page.text).not.toContain(vera.id);
  }
});

it('[006-AC18] a post that is deleted or does not exist is not found', async () => {
  const deleted = await savedPost(anna.id, { deletedAt: new Date() });

  for (const id of [deleted.id, randomUUID(), 'anything', '%00']) {
    for (const person of [anna, boris]) {
      const answers = [await like(person, id), await unlike(person, id)];
      expect(answers.map((res) => [res.status, res.body.code])).toEqual(Array(2).fill([404, 'not_found']));
    }
  }
  expect(await rowsOf(deleted.id)).toEqual([]);
});

describe('[006-AC19] whose like it is', () => {
  it('a guest is refused', async () => {
    const { id } = await savedPost(anna.id);
    const path = `/api/posts/${id}/like`;

    const answers = [await request(app).put(path), await request(app).delete(path)];

    expect(answers.map((res) => [res.status, res.body.code])).toEqual(Array(2).fill([401, 'login_required']));
    expect(await rowsOf(id)).toEqual([]);
  });

  it('another person in the request changes nothing', async () => {
    const { id } = await savedPost(anna.id);

    await boris.put(`/api/posts/${id}/like`, { accountId: vera.id, username: vera.username });

    expect((await rowsOf(id)).map(({ accountId }) => accountId)).toEqual([boris.id]);
  });
});

describe('[006-AC20] too many likes a minute', () => {
  // setting and taking back count together
  async function press(person: Person, id: string, count: number, address: () => string) {
    const statuses = [];
    for (let i = 0; i < count; i++) {
      statuses.push((await (i % 2 ? unlike : like)(person, id).set('X-Forwarded-For', address())).status);
    }
    return statuses;
  }

  it('the 61st of an account is refused and saves nothing; comments still work', async () => {
    const { id } = await savedPost(anna.id);
    expect(new Set(await press(boris, id, 60, uniqueAddress))).toEqual(new Set([200]));

    const res = await like(boris, id).set('X-Forwarded-For', uniqueAddress());

    expect([res.status, res.body]).toEqual([429, { code: 'too_many_requests', message: 'Too many requests' }]);
    expect(await rowsOf(id)).toEqual([]);
    expect((await boris.post(`/api/posts/${id}/comments`, { requestId: randomUUID(), text: 'Hello' })).status).toBe(201);
  });

  it('the 181st of an address is refused, whatever the account', async () => {
    const { id } = await savedPost(anna.id);
    const last = await newPerson(app);
    const address = uniqueAddress();
    const statuses = await Promise.all([anna, boris, vera].map((person) => press(person, id, 60, () => address)));
    expect(new Set(statuses.flat())).toEqual(new Set([200]));

    expect((await like(last, id).set('X-Forwarded-For', address)).status).toBe(429);
    expect((await like(last, id).set('X-Forwarded-For', uniqueAddress())).status).toBe(200);
  });
});
