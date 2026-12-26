import { beforeEach, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { mixed, newPerson, savedPost } = await import('./posts.js');
const { savedReel } = await import('./reels.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
let anna: Person;
// anna follows these two
let boris: Person;
let vera: Person;
let stranger: Person;

const follow = (person: Person) => anna.put(`/api/profiles/${person.username}/follow`);

beforeEach(async () => {
  // everybody sees one feed, so posts of other tests must not be in it
  await prisma.reelFile.deleteMany();
  await prisma.photo.deleteMany();
  await prisma.post.deleteMany();
  [anna, boris, vera, stranger] = await Promise.all([newPerson(app), newPerson(app), newPerson(app), newPerson(app)]);
  await Promise.all([follow(boris), follow(vera)]);
});

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);
const repost = (person: Person, postId: string, createdAt = new Date()) =>
  prisma.repost.create({ data: { postId, accountId: person.id, createdAt } });

type FeedPost = { id: string; repostedBy: { username: string; others: number } | null };
const part = async (after = '') =>
  (await anna.get(`/api/feed${after && `?after=${encodeURIComponent(after)}`}`)).body as { posts: FeedPost[]; next: string | null };
const shown = async () => (await part()).posts.map(({ id, repostedBy }) => [id, repostedBy]);

it('[014-AC5] a repost of somebody I follow stands among those I follow by its date, with the name', async () => {
  const old = await savedPost(stranger.id, { createdAt: minutesAgo(600) });
  const reel = await savedReel(stranger.id, { createdAt: minutesAgo(700) });
  const newest = await savedPost(stranger.id, { createdAt: minutesAgo(1) });
  const ofBoris = await savedPost(boris.id, { createdAt: minutesAgo(10) });
  await repost(boris, old.id, minutesAgo(5));
  await repost(vera, reel.id, minutesAgo(20));

  expect(await shown()).toEqual([
    [old.id, { username: boris.username, others: 0 }],
    [ofBoris.id, null],
    [newest.id, null],
    [reel.id, { username: vera.username, others: 0 }],
  ]);
  // the date under the publication is still its own
  expect((await part()).posts[0]).toMatchObject({ createdAt: old.createdAt.toISOString(), author: stranger.username });
});

it('[014-AC5] reposts of mine and of those I do not follow change nothing', async () => {
  const older = await savedPost(stranger.id, { createdAt: minutesAgo(9) });
  const newer = await savedPost(stranger.id, { createdAt: minutesAgo(8) });
  await repost(anna, older.id);
  await repost(await newPerson(app), older.id);

  expect(await shown()).toEqual([[newer.id, null], [older.id, null]]);
});

it('[014-AC6] many reposts are one entry by the newest of them, also when I follow the author', async () => {
  const third = await newPerson(app);
  await follow(third);
  const ofBoris = await savedPost(boris.id, { createdAt: minutesAgo(60) });
  const between = await savedPost(boris.id, { createdAt: minutesAgo(5) });
  await repost(vera, ofBoris.id, minutesAgo(3));
  await repost(third, ofBoris.id, minutesAgo(30));
  // nobody I follow, so not counted
  await repost(stranger, ofBoris.id, minutesAgo(1));

  expect(await shown()).toEqual([
    [ofBoris.id, { username: vera.username, others: 1 }],
    [between.id, null],
  ]);
});

it('[014-AC7] without reposts the publication is in its usual place', async () => {
  const older = await savedPost(stranger.id, { createdAt: minutesAgo(9) });
  const newer = await savedPost(stranger.id, { createdAt: minutesAgo(8) });
  const usual = [[newer.id, null], [older.id, null]];
  await repost(boris, older.id);
  await repost(vera, older.id);
  expect((await shown())[0]![0]).toBe(older.id);

  await boris.delete(`/api/posts/${older.id}/repost`);
  expect((await shown())[0]).toEqual([older.id, { username: vera.username, others: 0 }]);
  await anna.delete(`/api/profiles/${vera.username}/follow`);
  expect(await shown()).toEqual(usual);
});

// how many entries are of those I follow
it.each([4, 10, 13, 20])('[014-AC8] parts neither repeat nor miss a publication when the turns go on across them, with %i', async (first) => {
  const [followed, strangers]: string[][] = [[], []];
  for (let i = 0; i < 24; i++) {
    const mine = i < first;
    const isRepost = mine && i % 2 === 0;
    const { id } = await savedPost(mine && !isRepost ? boris.id : stranger.id, { createdAt: minutesAgo(mine && !isRepost ? 100 + i : 1 + i) });
    if (isRepost) for (const person of [boris, vera]) await repost(person, id, minutesAgo(100 + i));
    (mine ? followed : strangers)!.push(id);
  }

  const parts = [await part()];
  while (parts.at(-1)!.next) parts.push(await part(parts.at(-1)!.next!));

  expect(parts.map(({ posts }) => posts.length)).toEqual([10, 10, 4]);
  expect(parts.flatMap(({ posts }) => posts.map(({ id }) => id))).toEqual(mixed(followed!, strangers!));
});

it('[014-AC8] parts neither repeat nor miss when everything has one date', async () => {
  const date = minutesAgo(5);
  const expected = [];
  for (let i = 0; i < 25; i++) {
    const { id } = await savedPost(i % 2 ? boris.id : stranger.id, { createdAt: date });
    if (i % 2 === 0) await repost(vera, id, date);
    expected.push(id);
  }

  const parts = [await part()];
  while (parts.at(-1)!.next) parts.push(await part(parts.at(-1)!.next!));

  expect(parts.map(({ posts }) => posts.length)).toEqual([10, 10, 5]);
  expect(parts.flatMap(({ posts }) => posts.map(({ id }) => id)).toSorted()).toEqual(expected.toSorted());
});

it('[014-AC12] a deleted original leaves the feed', async () => {
  const { id } = await savedPost(stranger.id);
  await repost(boris, id);
  expect(await shown()).toHaveLength(1);

  await stranger.delete(`/api/posts/${id}`);

  expect(await part()).toEqual({ posts: [], next: null });
});

it('[014-AC14] the feed has no ids of accounts', async () => {
  await repost(boris, (await savedPost(stranger.id)).id);

  const { text } = await anna.get('/api/feed');

  for (const person of [boris, stranger]) expect(text).not.toContain(person.id);
});
