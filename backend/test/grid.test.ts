import request from 'supertest';
import { beforeEach, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { newPerson, savedPost } = await import('./posts.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Awaited<ReturnType<typeof newPerson>>;
let boris: Awaited<ReturnType<typeof newPerson>>;

beforeEach(async () => {
  anna = await newPerson(app);
  boris = await newPerson(app);
});

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);
const grid = (after = '') => anna.get(`/api/profiles/${boris.username}/posts${after && `?after=${encodeURIComponent(after)}`}`);

it('[004-AC1] the grid and the number have the posts of this person that are not deleted, the newest first', async () => {
  const older = await savedPost(boris.id, { createdAt: minutesAgo(2) });
  const newer = await savedPost(boris.id, { createdAt: minutesAgo(1) });
  await savedPost(boris.id, { deletedAt: new Date() });
  await savedPost(anna.id);

  const res = await grid();

  expect(res.body).toEqual({
    posts: [
      { id: newer.id, photo: expect.stringContaining(newer.photos[0]!.smallKey), alt: '', photos: 1, isVideo: false },
      { id: older.id, photo: expect.stringContaining(older.photos[0]!.smallKey), alt: '', photos: 1, isVideo: false },
    ],
    next: null,
  });
  expect((await anna.get(`/api/profiles/${boris.username}`)).body.posts).toBe(2);
});

it('[004-AC1] a long grid comes in parts of 12, no post twice', async () => {
  for (let i = 0; i < 13; i++) await savedPost(boris.id);

  const first = (await grid()).body;
  const second = (await grid(first.next)).body;

  expect([first.posts.length, second.posts.length, second.next]).toEqual([12, 1, null]);
  expect(new Set([...first.posts, ...second.posts].map((post: { id: string }) => post.id)).size).toBe(13);
});

it('[004-AC13] a guest gets no grid, a wrong place is refused', async () => {
  expect((await request(app).get(`/api/profiles/${boris.username}/posts`)).status).toBe(401);
  expect((await grid('anything')).status).toBe(400);
});