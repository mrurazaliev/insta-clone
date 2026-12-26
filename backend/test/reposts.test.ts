import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { uniqueAddress } from './helpers.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost } = await import('./posts.js');
const { savedReel } = await import('./reels.js');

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

const repost = (person: Person, id: string) => person.put(`/api/posts/${id}/repost`);
const undo = (person: Person, id: string) => person.delete(`/api/posts/${id}/repost`);
const rowsOf = (postId: string) => prisma.repost.findMany({ where: { postId } });

describe('a repost', () => {
  it('[014-AC1] is made and taken back, and stays so when the post is read again', async () => {
    for (const { id } of [await savedPost(anna.id), await savedReel(anna.id)]) {
      expect((await boris.get(`/api/posts/${id}`)).body).toMatchObject({ reposts: 0, reposted: false });

      const made = await repost(boris, id);
      expect([made.status, made.body]).toEqual([200, { reposts: 1, reposted: true }]);
      expect((await boris.get(`/api/posts/${id}`)).body).toMatchObject({ reposts: 1, reposted: true });
      expect((await vera.get(`/api/posts/${id}`)).body).toMatchObject({ reposts: 1, reposted: false });

      const back = await undo(boris, id);
      expect([back.status, back.body]).toEqual([200, { reposts: 0, reposted: false }]);
      expect((await boris.get(`/api/posts/${id}`)).body).toMatchObject({ reposts: 0, reposted: false });
    }
  });

  it('[014-AC2] is one, in a row or at once, and keeps its date', async () => {
    const { id } = await savedPost(anna.id);

    const answers = await Promise.all(Array.from({ length: 10 }, () => repost(boris, id)));
    const rows = await rowsOf(id);
    const again = await repost(boris, id);

    expect(answers.map((res) => res.status)).toEqual(Array(10).fill(200));
    expect(again.body).toEqual({ reposts: 1, reposted: true });
    expect(rows).toHaveLength(1);
    expect(await rowsOf(id)).toEqual(rows);
  });

  it("[014-AC2] is taken back without an error when there is none, and only one's own", async () => {
    const { id } = await savedPost(anna.id);
    await repost(vera, id);

    const answers = await Promise.all(Array.from({ length: 5 }, () => undo(boris, id)));

    expect(answers.map((res) => [res.status, res.body])).toEqual(Array(5).fill([200, { reposts: 1, reposted: false }]));
    expect((await rowsOf(id)).map(({ accountId }) => accountId)).toEqual([vera.id]);
  });
});

it("[014-AC3] one's own publication cannot be reposted, but shows how many reposts it has", async () => {
  const { id } = await savedPost(anna.id);
  await repost(boris, id);

  const res = await repost(anna, id);

  expect([res.status, res.body.code]).toEqual([403, 'forbidden']);
  expect((await rowsOf(id)).map(({ accountId }) => accountId)).toEqual([boris.id]);
  expect((await anna.get(`/api/posts/${id}`)).body).toMatchObject({ own: true, reposts: 1, reposted: false });
});

it('[014-AC13] a publication that is deleted or does not exist is not found', async () => {
  const deleted = await savedPost(anna.id, { deletedAt: new Date() });

  for (const id of [deleted.id, randomUUID(), 'anything', '%00']) {
    for (const person of [anna, boris]) {
      const answers = [await repost(person, id), await undo(person, id)];
      expect(answers.map((res) => [res.status, res.body.code])).toEqual(Array(2).fill([404, 'not_found']));
    }
  }
  expect(await rowsOf(deleted.id)).toEqual([]);
});

describe('[014-AC14] whose repost it is', () => {
  it('a guest is refused', async () => {
    const { id } = await savedPost(anna.id);
    const path = `/api/posts/${id}/repost`;

    const answers = [await request(app).put(path), await request(app).delete(path)];

    expect(answers.map((res) => [res.status, res.body.code])).toEqual(Array(2).fill([401, 'login_required']));
    expect(await rowsOf(id)).toEqual([]);
  });

  it('another person in the request changes nothing, and nobody is told who reposted', async () => {
    const { id } = await savedPost(anna.id);

    await boris.put(`/api/posts/${id}/repost`, { accountId: vera.id, username: vera.username });

    expect((await rowsOf(id)).map(({ accountId }) => accountId)).toEqual([boris.id]);
    const page = await vera.get(`/api/posts/${id}`);
    for (const secret of [boris.id, boris.username, anna.id]) expect(page.text).not.toContain(secret);
  });
});

it('[014-AC15] reposts count together with likes: the 61st request in a minute is refused and saves nothing', async () => {
  const { id } = await savedPost(anna.id);
  const statuses = [];
  for (let i = 0; i < 60; i++) {
    const path = `/api/posts/${id}/${i < 30 ? 'like' : 'repost'}`;
    statuses.push((await (i % 2 ? boris.delete(path) : boris.put(path)).set('X-Forwarded-For', uniqueAddress())).status);
  }
  expect(new Set(statuses)).toEqual(new Set([200]));

  const res = await repost(boris, id).set('X-Forwarded-For', uniqueAddress());

  expect([res.status, res.body.code]).toEqual([429, 'too_many_requests']);
  expect(await rowsOf(id)).toEqual([]);
  expect((await repost(vera, id)).status).toBe(200);
});
