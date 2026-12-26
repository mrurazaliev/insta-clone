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

beforeEach(async () => {
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
});

const address = (postId: string, id: string) => `/api/posts/${postId}/comments/${id}/like`;
const like = (person: Person, postId: string, id: string) => person.put(address(postId, id));
const unlike = (person: Person, postId: string, id: string) => person.delete(address(postId, id));
const rowsOf = (commentId: string) => prisma.postCommentLike.findMany({ where: { commentId } });
const shown = async (person: Person, postId: string) => (await person.get(`/api/posts/${postId}/comments`)).body.comments[0];

async function postWithComment() {
  const post = await savedPost(anna.id);
  const comment = await prisma.postComment.create({
    data: { postId: post.id, authorId: anna.id, requestId: randomUUID(), text: 'a comment' },
  });
  return [post.id, comment.id] as const;
}

describe('the like of a comment', () => {
  it('[024-AC1] is set and taken back, everybody sees the number and only that', async () => {
    const [post, comment] = await postWithComment();

    const set = await like(boris, post, comment);
    expect([set.status, set.body]).toEqual([200, { likes: 1, liked: true }]);
    expect(await shown(boris, post)).toMatchObject({ likes: 1, liked: true });
    expect(await shown(anna, post)).toMatchObject({ likes: 1, liked: false });
    expect(JSON.stringify(await shown(anna, post))).not.toContain(boris.id);

    const back = await unlike(boris, post, comment);
    expect([back.status, back.body]).toEqual([200, { likes: 0, liked: false }]);
    expect(await shown(boris, post)).toMatchObject({ likes: 0, liked: false });
  });

  it('[024-AC2] is one, in a row or at once; it is taken back without an error when there is none', async () => {
    const [post, comment] = await postWithComment();

    const answers = await Promise.all(Array.from({ length: 10 }, () => like(boris, post, comment)));
    const [first] = await rowsOf(comment);
    const again = await like(boris, post, comment);

    expect(answers.map((res) => res.status)).toEqual(Array(10).fill(200));
    expect(again.body).toEqual({ likes: 1, liked: true });
    expect(await rowsOf(comment)).toEqual([first]);

    expect((await unlike(anna, post, comment)).body).toEqual({ likes: 1, liked: false });
  });
});

it('[024-AC12] no such comment, one of another post or of a deleted one is not found', async () => {
  const [post, comment] = await postWithComment();
  const other = await savedPost(anna.id);

  for (const [postId, id] of [[post, randomUUID()], [post, 'anything'], [post, '%00'], [other.id, comment]] as const) {
    for (const res of [await like(boris, postId, id), await unlike(boris, postId, id)]) {
      expect([res.status, res.body.code]).toEqual([404, 'comment_not_found']);
    }
  }

  await prisma.post.update({ where: { id: post }, data: { deletedAt: new Date() } });
  expect((await like(boris, post, comment)).status).toBe(404);
  expect(await rowsOf(comment)).toEqual([]);
});

it('[024-AC12] a guest is refused, another person in the request changes nothing', async () => {
  const [post, comment] = await postWithComment();

  const answers = [await request(app).put(address(post, comment)), await request(app).delete(address(post, comment))];
  expect(answers.map((res) => [res.status, res.body.code])).toEqual(Array(2).fill([401, 'login_required']));

  await boris.put(address(post, comment), { accountId: anna.id });
  expect((await rowsOf(comment)).map(({ accountId }) => accountId)).toEqual([boris.id]);
});

it('[024-AC13] the 61st like in a minute is refused, together with those of posts', async () => {
  const [post, comment] = await postWithComment();
  const statuses = [];
  for (let i = 0; i < 60; i++) {
    const press = i % 2 ? boris.put(`/api/posts/${post}/like`) : unlike(boris, post, comment);
    statuses.push((await press.set('X-Forwarded-For', uniqueAddress())).status);
  }
  expect(new Set(statuses)).toEqual(new Set([200]));

  const res = await like(boris, post, comment).set('X-Forwarded-For', uniqueAddress());

  expect([res.status, res.body.code]).toEqual([429, 'too_many_requests']);
  expect(await rowsOf(comment)).toEqual([]);
});
