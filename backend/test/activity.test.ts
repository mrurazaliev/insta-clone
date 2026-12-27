import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost } = await import('./posts.js');
const { savedReel } = await import('./reels.js');

vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
let anna: Person;
let boris: Person;

beforeEach(async () => {
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
});

const like = (person: Person, id: string) => person.put(`/api/posts/${id}/like`);
const comment = (person: Person, id: string, text: string) => person.post(`/api/posts/${id}/comments`, { requestId: randomUUID(), text });
const likes = async (person: Person, after = '') =>
  (await person.get(`/api/activity/likes${after && `?after=${encodeURIComponent(after)}`}`)).body as { posts: { id: string }[]; next: string | null };
const comments = async (person: Person, after = '') =>
  (await person.get(`/api/activity/comments${after && `?after=${encodeURIComponent(after)}`}`)).body as {
    comments: { id: string; text: string; post: { id: string; photo: string } }[];
    next: string | null;
  };

it('[040-AC7] likes and comments come in two lists, newest first, in parts', async () => {
  const liked: string[] = [];
  for (let i = 0; i < 13; i++) {
    const { id } = await (i % 2 ? savedReel(anna.id) : savedPost(anna.id));
    await prisma.postLike.create({ data: { postId: id, accountId: boris.id, createdAt: new Date(Date.UTC(2026, 11, 1, 0, i)) } });
    liked.push(id);
  }
  const written: string[] = [];
  for (let i = 0; i < 21; i++) {
    const { id } = await savedPost(anna.id);
    const row = await prisma.postComment.create({
      data: { postId: id, authorId: boris.id, requestId: randomUUID(), text: `c${i}`, createdAt: new Date(Date.UTC(2026, 11, 2, 0, i)) },
    });
    written.push(row.id);
  }

  const firstLikes = await likes(boris);
  const nextLikes = await likes(boris, firstLikes.next!);
  expect(firstLikes.posts).toHaveLength(12);
  expect(firstLikes.posts.map(({ id }) => id)).toEqual(liked.slice(1).reverse());
  expect(nextLikes.posts.map(({ id }) => id)).toEqual([liked[0]]);
  expect(nextLikes.next).toBeNull();

  const firstComments = await comments(boris);
  const nextComments = await comments(boris, firstComments.next!);
  expect(firstComments.comments).toHaveLength(20);
  expect(firstComments.comments.map(({ id }) => id)).toEqual(written.slice(1).reverse());
  expect(firstComments.comments[0]).toMatchObject({ text: 'c20', post: { photo: expect.any(String) } });
  expect(nextComments.comments.map(({ id }) => id)).toEqual([written[0]]);
  expect(nextComments.next).toBeNull();
});

it('[040-AC8] a deleted or closed publication and its comment are not shown', async () => {
  const open = await savedPost(anna.id);
  const deleted = await savedPost(anna.id);
  const closed = await savedPost(anna.id);
  for (const { id } of [open, deleted, closed]) {
    await like(boris, id);
    await comment(boris, id, 'kept');
  }
  await prisma.post.update({ where: { id: deleted.id }, data: { deletedAt: new Date() } });
  await prisma.account.update({ where: { id: anna.id }, data: { isPrivate: true } });

  expect((await likes(boris)).posts).toEqual([]);
  expect((await comments(boris)).comments).toEqual([]);

  await prisma.account.update({ where: { id: anna.id }, data: { isPrivate: false } });
  expect((await likes(boris)).posts.map(({ id }) => id).toSorted()).toEqual([open.id, closed.id].toSorted());
  expect((await comments(boris)).comments.map(({ post }) => post.id).toSorted()).toEqual([open.id, closed.id].toSorted());
});

it('[040-AC9] the lists belong to the session, and a guest gets login_required', async () => {
  const post = await savedPost(anna.id);
  await like(boris, post.id);
  await comment(boris, post.id, 'mine');

  expect((await likes(anna)).posts).toEqual([]);
  expect((await comments(anna)).comments).toEqual([]);
  expect((await boris.get(`/api/activity/likes?username=${anna.username}`)).body.posts.map(({ id }: { id: string }) => id)).toEqual([post.id]);

  const guest = [await request(app).get('/api/activity/likes'), await request(app).get('/api/activity/comments')];
  expect(guest.map((res) => [res.status, res.body.code])).toEqual([
    [401, 'login_required'],
    [401, 'login_required'],
  ]);
});
