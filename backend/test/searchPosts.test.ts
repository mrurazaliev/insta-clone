import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { newPerson, savedPost } = await import('./posts.js');
const { savedReel } = await import('./reels.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Awaited<ReturnType<typeof newPerson>>;
let boris: Awaited<ReturnType<typeof newPerson>>;
// posts of other tests do not have this word
let word: string;

beforeEach(async () => {
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
  word = `Word${randomUUID().slice(0, 8)}`;
});

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);
const search = (text: string, after = '') =>
  anna.get(`/api/search/posts?text=${encodeURIComponent(text)}${after && `&after=${encodeURIComponent(after)}`}`);
const found = async (text: string) => (await search(text)).body.posts.map(({ id }: { id: string }) => id);

it('[032-AC10] posts and Reels with these words in the caption, the newest first, mine too', async () => {
  const mine = await savedPost(anna.id, { caption: `${word} at the end`, createdAt: minutesAgo(3) });
  const his = await savedPost(boris.id, { caption: `before ${word.toUpperCase()}s after`, createdAt: minutesAgo(1) });
  const reel = await savedReel(boris.id, { caption: `a Reel, ${word}`, createdAt: minutesAgo(2) });
  await savedPost(boris.id, { caption: 'something else' });
  await savedPost(boris.id, { caption: word, deletedAt: new Date() });

  const { status, body } = await search(` ${word.toLowerCase()} `);

  expect(status).toBe(200);
  expect(body.posts.map(({ id }: { id: string }) => id)).toEqual([his.id, reel.id, mine.id]);
  expect(body.posts[0]).toEqual({ id: his.id, author: boris.username, photo: expect.any(String), alt: '', photos: 1, isVideo: false });
  expect(body.posts[1].isVideo).toBe(true);
  expect(body.next).toBeNull();
});

it('[032-AC10] the words stand together, in this order', async () => {
  const { id } = await savedPost(boris.id, { caption: `the ${word} by the sea` });

  expect(await found(`${word} by the`)).toEqual([id]);
  expect(await found(`sea ${word}`)).toEqual([]);
});

it('[032-AC10] parts go on without repeats and gaps, also when new posts appear', async () => {
  const posts = [];
  for (let i = 0; i < 14; i++) posts.push(await savedPost(boris.id, { caption: word, createdAt: minutesAgo(i + 1) }));
  const first = (await search(word)).body;
  await savedPost(boris.id, { caption: word });
  const second = (await search(word, first.next)).body;

  expect([...first.posts, ...second.posts].map(({ id }) => id)).toEqual(posts.map(({ id }) => id));
  expect([first.posts.length, second.next]).toEqual([12, null]);
});

it.each(['%', '_', '\\', '"', "'"])('[032-AC11] «%s» means only itself', async (sign) => {
  const { id } = await savedPost(boris.id, { caption: `${word}${sign}end` });
  await savedPost(boris.id, { caption: `${word}xend` });

  expect(await found(`${word}${sign}end`)).toEqual([id]);
});

it('[032-AC10] an empty, a too long and a wrong request', async () => {
  for (const text of ['', ' @ ', 'a'.repeat(65)]) expect((await search(text)).status).toBe(400);
  expect((await search(word, 'nonsense')).status).toBe(400);
  expect((await request(app).get(`/api/search/posts?text=${word}`)).status).toBe(401);
});
