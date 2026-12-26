import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, expect, it, vi } from 'vitest';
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

beforeEach(async () => {
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
});

const save = (person: Person, id: string) => person.put(`/api/posts/${id}/save`);
const unsave = (person: Person, id: string) => person.delete(`/api/posts/${id}/save`);
const part = async (person: Person, after = '') =>
  (await person.get(`/api/saved${after && `?after=${encodeURIComponent(after)}`}`)).body as { posts: { id: string }[]; next: string | null };
const savedBy = async (person: Person) => (await part(person)).posts.map(({ id }) => id);

it('[032-AC14] a post and a Reel are saved and taken back, and stay so when read again', async () => {
  // one's own can be saved too
  for (const { id } of [await savedPost(anna.id), await savedReel(anna.id), await savedPost(boris.id)]) {
    expect((await boris.get(`/api/posts/${id}`)).body).toMatchObject({ saved: false });

    for (let i = 0; i < 2; i++) {
      const made = await save(boris, id);
      expect([made.status, made.body]).toEqual([200, { saved: true }]);
    }
    expect((await boris.get(`/api/posts/${id}`)).body).toMatchObject({ saved: true });
    expect((await anna.get(`/api/posts/${id}`)).body).toMatchObject({ saved: false });

    for (let i = 0; i < 2; i++) {
      const back = await unsave(boris, id);
      expect([back.status, back.body]).toEqual([200, { saved: false }]);
    }
    expect((await boris.get(`/api/posts/${id}`)).body).toMatchObject({ saved: false });
  }
});

it('[032-AC16] the list has what was saved last first, with the authors, and parts neither repeat nor miss', async () => {
  const saved: string[] = [];
  for (let i = 0; i < 14; i++) {
    const { id } = await (i % 2 ? savedReel(anna.id) : savedPost(anna.id));
    // some at one moment
    await prisma.savedPost.create({ data: { postId: id, accountId: boris.id, createdAt: new Date(Date.UTC(2026, 11, 1, 0, i < 4 ? 0 : i)) } });
    saved.push(id);
  }

  const first = await part(boris);
  const second = await part(boris, first.next!);

  expect(first.posts).toHaveLength(12);
  expect(first.posts[0]).toMatchObject({ id: saved[13], author: anna.username, isVideo: true });
  expect(first.posts.slice(0, 10).map(({ id }) => id)).toEqual(saved.slice(4).reverse());
  expect(second.next).toBeNull();
  expect([...first.posts, ...second.posts].map(({ id }) => id).toSorted()).toEqual(saved.toSorted());
});

it('[032-AC17] a list belongs to one person, a guest gets nothing, and nobody is told who saved', async () => {
  const { id } = await savedPost(anna.id);
  await boris.put(`/api/posts/${id}/save`, { accountId: anna.id });

  expect(await savedBy(boris)).toEqual([id]);
  expect(await savedBy(anna)).toEqual([]);
  expect((await anna.get(`/api/saved?username=${boris.username}`)).body.posts).toEqual([]);
  expect(JSON.stringify((await anna.get(`/api/posts/${id}`)).body)).not.toContain(boris.username);

  const path = `/api/posts/${id}/save`;
  const guest = [await request(app).get('/api/saved'), await request(app).put(path), await request(app).delete(path)];
  expect(guest.map((res) => [res.status, res.body.code])).toEqual(Array(3).fill([401, 'login_required']));
});

it('[032-AC18] what is deleted or closed to me leaves the list, and comes back when it is open again', async () => {
  const vera = await newPerson(app);
  const [closed, deleted, stays] = [await savedPost(anna.id), await savedPost(vera.id), await savedReel(vera.id)];
  for (const { id } of [closed, deleted, stays]) await save(boris, id);
  const setPrivate = (isPrivate: boolean) => prisma.account.update({ where: { id: anna.id }, data: { isPrivate } });

  await setPrivate(true);
  await prisma.post.update({ where: { id: deleted.id }, data: { deletedAt: new Date() } });
  expect(await savedBy(boris)).toEqual([stays.id]);

  await setPrivate(false);
  expect(await savedBy(boris)).toEqual([stays.id, closed.id]);
});

it('[032-AC21] what is deleted, closed or does not exist cannot be saved', async () => {
  const deleted = await savedPost(anna.id, { deletedAt: new Date() });
  const closed = await savedPost(anna.id);
  await prisma.account.update({ where: { id: anna.id }, data: { isPrivate: true } });

  for (const id of [deleted.id, closed.id, randomUUID(), 'anything', '%00']) {
    const answers = [await save(boris, id), await unsave(boris, id)];
    expect(answers.map((res) => [res.status, res.body.code])).toEqual(Array(2).fill([404, 'not_found']));
  }
  expect(await prisma.savedPost.count({ where: { accountId: boris.id } })).toBe(0);
});
