import { beforeEach, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost } = await import('./posts.js');
const { follow } = await import('./stories.js');
const { expectNothing, makePrivate } = await import('./strangers.js');
const { randomUUID } = await import('node:crypto');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
let owner: Person;
let friend: Person;
let stranger: Person;
let post: Awaited<ReturnType<typeof savedPost>>;

// a private account, its follower who has reposted its post, and a stranger who follows that follower
beforeEach(async () => {
  [owner, friend, stranger] = await Promise.all([newPerson(app), newPerson(app), newPerson(app)]);
  await follow(friend.id, [owner]);
  await follow(stranger.id, [friend]);
  post = await savedPost(owner.id);
  await makePrivate(owner.id);
  expect((await friend.put(`/api/posts/${post.id}/repost`)).status).toBe(200);
});

const tab = (person: Person, of: Person) => person.get(`/api/profiles/${of.username}/reposts`);

it('[014-AC14] a repost shows a publication of a private account only to its followers', async () => {
  for (const address of ['/api/feed', `/api/profiles/${friend.username}/reposts`]) {
    expect(JSON.stringify((await stranger.get(address)).body), address).not.toContain(post.id);
  }
  expect((await tab(friend, friend)).body.posts).toMatchObject([{ id: post.id }]);
  expect((await tab(owner, friend)).body.posts).toMatchObject([{ id: post.id }]);

  // whoever is taken away loses it in the tab too
  await owner.delete(`/api/followers/${friend.username}`);
  expect((await tab(friend, friend)).body.posts).toEqual([]);
});

it('[014-AC14] a stranger reposts a publication of a private account like one that does not exist', async () => {
  await expectNothing(stranger, (id) => [['put', `/api/posts/${id}/repost`], ['delete', `/api/posts/${id}/repost`]], post.id, randomUUID());
  expect(await prisma.repost.count({ where: { postId: post.id } })).toBe(1);
});

it('[014-AC14] the tab of a private account is closed to a stranger, like its grid', async () => {
  const other = await savedPost(stranger.id);
  await owner.put(`/api/posts/${other.id}/repost`);
  const { status, body } = await tab(stranger, owner);
  expect([status, body.code]).toEqual([403, 'forbidden']);
  expect((await tab(friend, owner)).body.posts).toMatchObject([{ id: other.id }]);
});
