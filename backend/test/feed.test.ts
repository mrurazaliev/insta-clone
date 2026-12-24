import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost } = await import('./posts.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Awaited<ReturnType<typeof newPerson>>;

beforeEach(async () => {
  // everybody sees one feed, so posts of other tests must not be in it
  await prisma.photo.deleteMany();
  await prisma.post.deleteMany();
  anna = await newPerson(app);
});

const ids = (posts: { id: string }[]) => posts.map(({ id }) => id);
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);
const partAfter = (next: string) => anna.get(`/api/feed?after=${encodeURIComponent(next)}`);

it('[005-AC36] the feed has the posts of everybody, the newest first', async () => {
  const [boris, vera] = [await newPerson(app), await newPerson(app)];
  const middle = await savedPost(anna.id, { createdAt: minutesAgo(2) });
  const oldest = await savedPost(boris.id, { createdAt: minutesAgo(3) });
  const newest = await savedPost(vera.id, { createdAt: minutesAgo(1) });

  const res = await anna.get('/api/feed');

  expect(res.status).toBe(200);
  expect(res.body.next).toBeNull();
  expect(res.body.posts.map((post: { id: string; author: string; own: boolean }) => [post.id, post.author, post.own])).toEqual([
    [newest.id, vera.username, false],
    [middle.id, anna.username, true],
    [oldest.id, boris.username, false],
  ]);
});

it('an empty feed is an empty list', async () => {
  const res = await anna.get('/api/feed');

  expect([res.status, res.body]).toEqual([200, { posts: [], next: null }]);
});

describe('[005-AC39] the next parts neither repeat nor miss a post', () => {
  it('when posts have the same time', async () => {
    const createdAt = minutesAgo(1);
    const saved = [];
    for (let i = 0; i < 25; i++) saved.push(await savedPost(anna.id, { createdAt }));

    const first = (await anna.get('/api/feed')).body;
    const second = (await partAfter(first.next)).body;
    const third = (await partAfter(second.next)).body;

    expect([first, second, third].map(({ posts }) => posts.length)).toEqual([10, 10, 5]);
    expect(third.next).toBeNull();
    expect(ids([...first.posts, ...second.posts, ...third.posts]).sort()).toEqual(ids(saved).sort());
  });

  it('when posts appear and disappear meanwhile', async () => {
    const saved = [];
    for (let i = 0; i < 22; i++) saved.push(await savedPost(anna.id, { createdAt: minutesAgo(i + 1) }));
    const first = (await anna.get('/api/feed')).body;

    await savedPost(anna.id);
    // two that were shown, the last of them too, and one that was not
    await prisma.post.updateMany({ where: { id: { in: [saved[3]!.id, saved[9]!.id, saved[12]!.id] } }, data: { deletedAt: new Date() } });
    const second = (await partAfter(first.next)).body;
    const third = (await partAfter(second.next)).body;

    expect(ids(first.posts)).toEqual(ids(saved.slice(0, 10)));
    expect(ids([...second.posts, ...third.posts])).toEqual(ids(saved.slice(10).filter((_post, i) => i !== 2)));
  });

  it('exactly ten posts have no next part', async () => {
    for (let i = 0; i < 10; i++) await savedPost(anna.id);

    const res = await anna.get('/api/feed');

    expect([res.body.posts.length, res.body.next]).toEqual([10, null]);
  });
});

it('[005-AC44] a request for 100 posts gets 10', async () => {
  for (let i = 0; i < 12; i++) await savedPost(anna.id);

  const res = await anna.get('/api/feed?limit=100&take=100');

  expect(res.body.posts).toHaveLength(10);
});

it.each(['', 'anything', '2026-12-24T10:00:00.000Z', '2026-99-99T10:00:00.000Z_01a2a98e-2c9d-7562-b2d7-cd435acf9afc', '2026-12-24T10:00:00.000Z_%00'])(
  'a wrong place in the feed, "%s", is refused',
  async (after) => {
    const res = await anna.get(`/api/feed?after=${after}`);

    expect([res.status, res.body.code]).toEqual([400, 'bad_request']);
  },
);

it('[005-AC66] a guest gets no feed', async () => {
  await savedPost(anna.id);

  const res = await request(app).get('/api/feed');

  expect([res.status, res.body]).toEqual([401, { code: 'login_required', message: expect.any(String) }]);
});
