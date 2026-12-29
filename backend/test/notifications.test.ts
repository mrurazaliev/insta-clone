import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost } = await import('./posts.js');
const { savedReel } = await import('./reels.js');
const { hoursAgo, savedStory, watch } = await import('./stories.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
type Row = { key: string; kind: string; username: string; createdAt: string; text: string | null; postId: string | null; photo: string | null; available: boolean };
let anna: Person;
let boris: Person;
let vera: Person;

beforeEach(async () => {
  [anna, boris, vera] = await Promise.all([newPerson(app), newPerson(app), newPerson(app)]);
});

const ask = async (person: Person, after = '') =>
  (await person.get(`/api/notifications${after && `?after=${encodeURIComponent(after)}`}`)).body as { notifications: Row[]; next: string | null; seenTo: string | null };
const kinds = async (person: Person) => (await ask(person)).notifications.map(({ kind }) => kind);
const number = async (person: Person) => (await person.get('/api/chats/news')).body.notifications as number;

const saveComment = (author: Person, postId: string, text = 'Nice', parentId?: string, createdAt = new Date()) =>
  prisma.postComment.create({ data: { postId, authorId: author.id, requestId: randomUUID(), text, parentId, createdAt } });
const saveStoryComment = (author: Person, storyId: string, text: string, createdAt = new Date()) =>
  prisma.storyComment.create({ data: { storyId, authorId: author.id, requestId: randomUUID(), text, createdAt } });

describe('the list', () => {
  it('[017-AC1] every kind of action is a row, from the newest to the oldest', async () => {
    const post = await savedPost(anna.id);
    const reel = await savedReel(anna.id);
    const story = await savedStory(anna.id);
    const other = await savedPost(vera.id);
    const mine = await saveComment(anna, other.id);

    await boris.put(`/api/profiles/${anna.username}/follow`);
    await boris.put(`/api/posts/${post.id}/like`);
    const long = 'x'.repeat(150);
    await saveComment(boris, reel.id, long);
    await boris.put(`/api/posts/${reel.id}/repost`);
    await saveComment(boris, other.id, 'I agree', mine.id);
    await prisma.postCommentLike.create({ data: { commentId: mine.id, accountId: boris.id } });
    await watch(story.id, boris.id, { likedAt: new Date() });
    await saveStoryComment(boris, story.id, 'Wow');

    const { notifications, next } = await ask(anna);
    const row = { username: boris.username, avatar: null, createdAt: expect.any(String), key: expect.any(String), available: true };
    const postPhoto = expect.stringContaining(post.photos[0]!.smallKey);
    const reelPhoto = expect.stringContaining(reel.cover.smallKey!);
    const otherPhoto = expect.stringContaining(other.photos[0]!.smallKey);
    const storyPhoto = expect.stringContaining(story.file.fileKey);
    expect(notifications).toEqual([
      { ...row, kind: 'storyComment', text: 'Wow', postId: null, photo: storyPhoto },
      { ...row, kind: 'storyLike', text: null, postId: null, photo: storyPhoto },
      { ...row, kind: 'commentLike', text: null, postId: other.id, photo: otherPhoto },
      { ...row, kind: 'answer', text: 'I agree', postId: other.id, photo: otherPhoto },
      { ...row, kind: 'repost', text: null, postId: reel.id, photo: reelPhoto },
      { ...row, kind: 'postComment', text: long.slice(0, 100), postId: reel.id, photo: reelPhoto },
      { ...row, kind: 'postLike', text: null, postId: post.id, photo: postPhoto },
      { ...row, kind: 'follow', text: null, postId: null, photo: null, follow: { followed: false, requested: false, isPrivate: false } },
    ]);
    expect(next).toBeNull();
    // the date of a follow is taken from its id
    expect(Math.abs(Date.now() - new Date(notifications.at(-1)!.createdAt).getTime())).toBeLessThan(60_000);
    expect(await number(anna)).toBe(8);
    // nobody else hears of it
    expect(await kinds(boris)).toEqual([]);
    expect(await kinds(vera)).toEqual(['postComment', 'postComment']);
  });

  it('[017-AC1] an answer to my comment under my own post is one row', async () => {
    const post = await savedPost(anna.id);
    const mine = await saveComment(anna, post.id);
    await saveComment(boris, post.id, 'I agree', mine.id);
    // an answer to somebody else under my post is a comment for me
    const theirs = await saveComment(vera, post.id);
    await saveComment(boris, post.id, 'Me too', theirs.id);

    expect(await kinds(anna)).toEqual(['postComment', 'postComment', 'answer']);
    expect(await kinds(vera)).toEqual(['answer']);
  });

  it('[017-AC2] nothing about my own actions', async () => {
    const post = await savedPost(anna.id);
    const story = await savedStory(anna.id);
    const mine = await saveComment(anna, post.id);
    await saveComment(anna, post.id, 'And more', mine.id);
    await anna.put(`/api/posts/${post.id}/like`);
    await prisma.postCommentLike.create({ data: { commentId: mine.id, accountId: anna.id } });
    await prisma.repost.create({ data: { postId: post.id, accountId: anna.id } });
    await watch(story.id, anna.id, { likedAt: new Date() });
    await saveStoryComment(anna, story.id, 'Mine');

    expect(await kinds(anna)).toEqual([]);
    expect(await number(anna)).toBe(0);
  });

  it('[017-AC3] what was taken back is gone from the list and the number', async () => {
    const post = await savedPost(anna.id);
    const story = await savedStory(anna.id);
    const { id } = await saveComment(boris, post.id);
    await watch(story.id, boris.id);
    const paths = [`posts/${post.id}/like`, `posts/${post.id}/repost`, `profiles/${anna.username}/follow`, `stories/${story.id}/like`];
    for (const path of paths) expect((await boris.put(`/api/${path}`)).ok, path).toBe(true);
    expect([(await kinds(anna)).length, await number(anna)]).toEqual([5, 5]);

    for (const path of [...paths, `posts/${post.id}/comments/${id}`]) expect((await boris.delete(`/api/${path}`)).ok, path).toBe(true);
    expect([await kinds(anna), await number(anna)]).toEqual([[], 0]);
  });

  it('[017-AC4] parts of 20 neither repeat nor miss, also with equal dates', async () => {
    const at = new Date(Date.now() - 60_000);
    const post = await savedPost(anna.id);
    const reel = await savedReel(anna.id);
    for (let i = 0; i < 30; i++) await saveComment(i % 2 ? boris : vera, i % 3 ? post.id : reel.id, `${i}`, undefined, i < 25 ? at : hoursAgo(i));
    for (const postId of [post.id, reel.id]) await prisma.postLike.createMany({ data: [boris, vera].map(({ id }) => ({ postId, accountId: id, createdAt: at })) });

    const first = await ask(anna);
    expect(first.notifications).toHaveLength(20);
    // a new one meanwhile changes nothing in the next part
    await saveComment(boris, post.id, 'late');
    const second = await ask(anna, first.next!);
    const keys = [...first.notifications, ...second.notifications].map(({ key }) => key);
    expect([keys.length, new Set(keys).size, second.next]).toEqual([34, 34, null]);
  });

  it('[017-AC11] a deleted publication and a Story that is over are rows without a photo', async () => {
    const post = await savedPost(anna.id);
    const story = await savedStory(anna.id, { createdAt: hoursAgo(25) });
    await boris.put(`/api/posts/${post.id}/like`);
    await watch(story.id, boris.id, { likedAt: hoursAgo(20) });
    await prisma.post.update({ where: { id: post.id }, data: { deletedAt: new Date() } });

    const gone = { postId: null, photo: null, available: false };
    expect((await ask(anna)).notifications).toMatchObject([
      { kind: 'postLike', ...gone },
      { kind: 'storyLike', ...gone },
    ]);
  });
});

it('[017-AC11] [044-AC1] [044-AC2] a deleted Story leaves its rows where they were, without a photo and a text, and the number as it was', async () => {
  const post = await savedPost(anna.id);
  const story = await savedStory(anna.id);
  await watch(story.id, vera.id);
  await watch(story.id, boris.id, { likedAt: hoursAgo(3) });
  await saveComment(vera, post.id, 'Nice', undefined, hoursAgo(2));
  await saveStoryComment(boris, story.id, 'Wow', hoursAgo(1));
  // the like was seen, the two comments are new
  await anna.put('/api/notifications/seen', { to: hoursAgo(2.5) });
  const before = await ask(anna);
  expect([before.notifications.map(({ kind }) => kind), await number(anna)]).toEqual([['storyComment', 'postComment', 'storyLike'], 2]);

  expect((await anna.delete(`/api/stories/${story.id}`)).status).toBe(204);

  const gone = { photo: null, text: null, postId: null, available: false };
  const expected = before.notifications.map((row) => (row.kind === 'postComment' ? { ...row, photo: expect.any(String) } : { ...row, ...gone }));
  const after = await ask(anna);
  expect(after).toEqual({ ...before, notifications: expected });
  expect(JSON.stringify(after)).not.toContain(story.id);
  expect(await number(anna)).toBe(2);
  const comments = (await anna.get('/api/notifications?filter=comments')).body.notifications;
  expect(comments).toEqual(expected.slice(0, 2));
  // nobody else hears of it
  expect(await kinds(boris)).toEqual([]);
});

it('[017-AC11] what a private account has closed is not shown: neither the photo nor the answer there', async () => {
  const post = await savedPost(vera.id);
  const { id: followId } = await prisma.follow.create({ data: { followerId: anna.id, followedId: vera.id } });
  const mine = await saveComment(anna, post.id);
  await saveComment(boris, post.id, 'a secret', mine.id);
  await prisma.account.update({ where: { id: vera.id }, data: { isPrivate: true } });
  expect((await ask(anna)).notifications).toMatchObject([{ kind: 'answer', text: 'a secret', postId: post.id, available: true }]);

  await prisma.follow.delete({ where: { id: followId } });
  expect((await ask(anna)).notifications).toMatchObject([{ kind: 'answer', text: null, postId: null, photo: null, available: false }]);
});

it('[017-AC12] a guest is refused, a bad place too, and no answer has the id of an account', async () => {
  const guest = [await request(app).get('/api/notifications'), await request(app).put('/api/notifications/seen').send({ to: new Date() })];
  expect(guest.map(({ status, body }) => [status, body.code])).toEqual(Array(2).fill([401, 'login_required']));

  for (const place of ['x', `${new Date().toISOString()}`, `yesterday_follow:1`]) {
    expect((await anna.get(`/api/notifications?after=${encodeURIComponent(place)}`)).status, place).toBe(400);
  }

  const post = await savedPost(anna.id);
  await boris.put(`/api/posts/${post.id}/like`);
  await boris.put(`/api/posts/${post.id}/repost`);
  const text = JSON.stringify((await anna.get('/api/notifications')).body);
  for (const { id } of [anna, boris]) expect(text).not.toContain(id);
});
