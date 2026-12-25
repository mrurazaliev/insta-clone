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

const write = (person: Person, postId: string, answerTo?: unknown, changes: object = {}) =>
  person.post(`/api/posts/${postId}/comments`, { requestId: randomUUID(), text: 'an answer', answerTo, ...changes });
const answersOf = (person: Person, postId: string, id: string, query = '') => person.get(`/api/posts/${postId}/comments/${id}/answers${query}`);
const remove = (person: Person, postId: string, id: string) => person.delete(`/api/posts/${postId}/comments/${id}`);
const list = async (postId: string) => (await anna.get(`/api/posts/${postId}/comments`)).body;
const idsOf = (comments: { id: string }[]) => comments.map(({ id }) => id);

// a comment as it lies in the database
const saved = (postId: string, parentId?: string, createdAt = new Date()) =>
  prisma.postComment.create({ data: { postId, parentId, authorId: boris.id, requestId: randomUUID(), text: 'a comment', createdAt } });

async function postWithComment() {
  const post = await savedPost(anna.id);
  return [post.id, (await saved(post.id)).id] as const;
}

it('[024-AC5] [024-AC6] an answer stands under its comment, not in the list, and the number of the post counts it', async () => {
  const [post, comment] = await postWithComment();

  const res = await write(vera, post, comment);

  expect([res.status, res.body]).toEqual([201, expect.objectContaining({ parentId: comment, text: 'an answer', author: vera.username })]);
  const { count, comments } = await list(post);
  expect([count, idsOf(comments), comments[0].answers]).toEqual([2, [comment], 1]);
  expect((await anna.get(`/api/posts/${post}`)).body.comments).toBe(2);
  expect((await answersOf(boris, post, comment)).body).toEqual({ comments: [{ ...res.body, mayDelete: false }], next: null });
});

it('[024-AC7] answers come from old to new in parts of 20, without repeats and gaps, while a new one is written', async () => {
  const [post, comment] = await postWithComment();
  const old = [];
  // five at a time
  for (let i = 0; i < 25; i++) old.push(await saved(post, comment, new Date(Date.now() - 60_000 * (5 - Math.floor(i / 5)))));

  const first = (await answersOf(vera, post, comment)).body;
  await remove(anna, post, first.comments[19].id);
  const added = (await write(vera, post, comment)).body;
  const second = (await answersOf(vera, post, comment, `?after=${first.next}`)).body;

  expect([first.comments.length, second.comments.length, second.next]).toEqual([20, 6, null]);
  expect(idsOf([...first.comments, ...second.comments])).toEqual([...idsOf(old), added.id]);
  expect((await answersOf(vera, post, comment, '?after=anything')).status).toBe(400);
});

it('[024-AC8] an answer to an answer stands under the same comment', async () => {
  const [post, comment] = await postWithComment();
  const answer = (await write(vera, post, comment)).body;

  const res = await write(boris, post, answer.id);

  expect(res.body.parentId).toBe(comment);
  expect(idsOf((await answersOf(anna, post, comment)).body.comments)).toEqual([answer.id, res.body.id]);
});

describe('[024-AC9] deleting', () => {
  it('a comment takes its answers and all the likes with it', async () => {
    const [post, comment] = await postWithComment();
    const other = await saved(post);
    const answer = await saved(post, comment);
    for (const id of [comment, answer.id]) await vera.put(`/api/posts/${post}/comments/${id}/like`);

    expect((await remove(boris, post, comment)).status).toBe(204);

    expect(idsOf(await prisma.postComment.findMany({ where: { postId: post } }))).toEqual([other.id]);
    expect(await prisma.postCommentLike.count({ where: { commentId: { in: [comment, answer.id] } } })).toBe(0);
    expect((await list(post)).count).toBe(1);
  });

  it('an answer is deleted by its author and by the author of the post, by nobody else', async () => {
    const [post, comment] = await postWithComment();
    const [first, second] = [await saved(post, comment), await saved(post, comment)];

    expect((await remove(vera, post, first.id)).status).toBe(403);
    expect((await remove(boris, post, first.id)).status).toBe(204);
    expect((await remove(anna, post, second.id)).status).toBe(204);
    expect((await list(post)).comments[0].answers).toBe(0);
  });
});

it('[024-AC10] [024-AC12] no such comment, a deleted one or one of another post: nothing is saved', async () => {
  const [post, comment] = await postWithComment();
  const [other, foreign] = await postWithComment();
  await remove(boris, post, comment);

  for (const id of [comment, foreign, randomUUID(), 'anything']) {
    for (const res of [await write(vera, post, id), await answersOf(vera, post, id)]) {
      expect([res.status, res.body.code]).toEqual([404, 'comment_not_found']);
    }
  }
  expect((await write(vera, post, 5)).status).toBe(400);
  expect((await list(post)).count).toBe(0);

  await prisma.post.update({ where: { id: other }, data: { deletedAt: new Date() } });
  for (const res of [await write(vera, other, foreign), await answersOf(vera, other, foreign)]) expect(res.status).toBe(404);
});

it('[024-AC10] the comment is deleted while its answer is being saved', async () => {
  const [post, comment] = await postWithComment();

  // the answer has found the comment and waits for the end of the deleting
  const sending = await prisma.$transaction(async (tx) => {
    await tx.postComment.delete({ where: { id: comment } });
    const answer = write(vera, post, comment).then((res) => res);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    // in an object, so that the deleting does not wait for it
    return { answer };
  });
  const res = await sending.answer;

  expect([res.status, res.body.code]).toEqual([404, 'comment_not_found']);
  expect((await list(post)).count).toBe(0);
});

it('[024-AC11] one sending makes one answer', async () => {
  const [post, comment] = await postWithComment();
  const requestId = randomUUID();

  const all = await Promise.all(Array.from({ length: 5 }, () => write(vera, post, comment, { requestId })));

  expect(all.map((res) => res.status).sort()).toEqual([200, 200, 200, 200, 201]);
  expect(new Set(all.map((res) => res.body.id)).size).toBe(1);
  expect((await list(post)).comments[0].answers).toBe(1);
});

it('[024-AC12] a guest neither reads nor writes answers', async () => {
  const [post, comment] = await postWithComment();
  const path = `/api/posts/${post}/comments`;

  const all = [
    await request(app).get(`${path}/${comment}/answers`),
    await request(app).post(path).send({ requestId: randomUUID(), text: 'guest', answerTo: comment }),
  ];

  expect(all.map((res) => res.status)).toEqual([401, 401]);
  expect((await list(post)).count).toBe(1);
});

it('[024-AC13] the 21st comment in a minute is refused, together with answers', async () => {
  const [post, comment] = await postWithComment();
  const statuses = [];
  for (let i = 0; i < 20; i++) statuses.push((await write(vera, post, i % 2 ? comment : undefined).set('X-Forwarded-For', uniqueAddress())).status);
  expect(new Set(statuses)).toEqual(new Set([201]));

  expect((await write(vera, post, comment).set('X-Forwarded-For', uniqueAddress())).status).toBe(429);
  expect((await list(post)).count).toBe(21);
});
