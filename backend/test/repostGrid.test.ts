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
let vera: Person;

beforeEach(async () => {
  [anna, boris, vera] = await Promise.all([newPerson(app), newPerson(app), newPerson(app)]);
});

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);
const reposted = (person: Person, postId: string, createdAt = new Date()) =>
  prisma.repost.create({ data: { postId, accountId: person.id, createdAt } });
const tab = (after = '') => anna.get(`/api/profiles/${boris.username}/reposts${after && `?after=${encodeURIComponent(after)}`}`);

it('[014-AC9] the tab has the reposts of this person, the newest repost first, with the author of each', async () => {
  const photo = await savedPost(anna.id, { createdAt: minutesAgo(1) });
  const reel = await savedReel(vera.id, { createdAt: minutesAgo(9) });
  const other = await savedPost(vera.id);
  await savedPost(boris.id);
  await reposted(boris, photo.id, minutesAgo(5));
  await reposted(boris, reel.id, minutesAgo(3));
  await reposted(anna, other.id);

  const res = await tab();

  expect(res.body).toEqual({
    posts: [
      { id: reel.id, author: vera.username, photo: expect.stringContaining(reel.cover.smallKey!), alt: '', photos: 1, isVideo: true },
      { id: photo.id, author: anna.username, photo: expect.stringContaining(photo.photos[0]!.smallKey), alt: '', photos: 1, isVideo: false },
    ],
    next: null,
  });
  // reposts are not publications of this person
  expect((await anna.get(`/api/profiles/${boris.username}`)).body.posts).toBe(1);
  expect((await anna.get(`/api/profiles/${boris.username}/posts`)).body.posts).toHaveLength(1);
});

it('[014-AC10] a long tab comes in parts of 12 without repeats or gaps, also when reposts have one date', async () => {
  const date = minutesAgo(5);
  const ids = [];
  for (let i = 0; i < 25; i++) {
    const { id } = await savedPost(vera.id);
    await reposted(boris, id, i < 20 ? date : minutesAgo(i));
    ids.push(id);
  }

  const first = (await tab()).body;
  // one that appears meanwhile moves nothing
  await reposted(boris, (await savedPost(vera.id)).id);
  const second = (await tab(first.next)).body;
  const third = (await tab(second.next)).body;

  expect([first, second, third].map((part) => part.posts.length)).toEqual([12, 12, 1]);
  expect(third.next).toBeNull();
  const shown = [first, second, third].flatMap((part) => part.posts.map((post: { id: string }) => post.id));
  expect(shown.toSorted()).toEqual(ids.toSorted());
});

it('[014-AC12] a deleted original leaves the tab', async () => {
  const { id } = await savedPost(vera.id);
  await reposted(boris, id);
  expect((await tab()).body.posts).toHaveLength(1);

  await vera.delete(`/api/posts/${id}`);

  expect((await tab()).body).toEqual({ posts: [], next: null });
});

it('[014-AC14] a guest gets no tab, a wrong place is refused, and there are no ids of accounts', async () => {
  await reposted(boris, (await savedPost(vera.id)).id);

  expect((await request(app).get(`/api/profiles/${boris.username}/reposts`)).status).toBe(401);
  expect((await tab('anything')).status).toBe(400);
  const { text } = await tab();
  for (const person of [boris, vera]) expect(text).not.toContain(person.id);
});
