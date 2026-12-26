import request from 'supertest';
import { beforeEach, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost, waitingPhotos } = await import('./posts.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Awaited<ReturnType<typeof newPerson>>;
let boris: Awaited<ReturnType<typeof newPerson>>;

beforeEach(async () => {
  // everybody sees one Explore, so posts of other tests must not be in it
  await prisma.photo.deleteMany();
  await prisma.post.deleteMany();
  anna = await newPerson(app);
  boris = await newPerson(app);
});

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);
const explore = async (after = '') => (await anna.get(`/api/explore${after && `?after=${encodeURIComponent(after)}`}`)).body;
const ids = (posts: { id: string }[]) => posts.map(({ id }) => id);

it('[007-AC8] posts of people I do not follow, without mine and the deleted ones, the newest first', async () => {
  const [vera, gleb] = [await newPerson(app), await newPerson(app)];
  await anna.put(`/api/profiles/${vera.username}/follow`);
  // who follows me is not whom I follow
  await gleb.put(`/api/profiles/${anna.username}/follow`);
  const older = await savedPost(boris.id, { createdAt: minutesAgo(5) });
  const newer = await savedPost(gleb.id, { createdAt: minutesAgo(4) });
  await savedPost(vera.id);
  await savedPost(anna.id);
  await savedPost(boris.id, { deletedAt: new Date() });

  const answer = await explore();

  expect(ids(answer.posts)).toEqual(ids([newer, older]));
  expect(answer.next).toBeNull();
});

it('[007-AC9] following and unfollowing change Explore', async () => {
  const { id } = await savedPost(boris.id);
  expect(ids((await explore()).posts)).toEqual([id]);

  await anna.put(`/api/profiles/${boris.username}/follow`);
  expect(await explore()).toEqual({ posts: [], next: null });

  await anna.delete(`/api/profiles/${boris.username}/follow`);
  expect(ids((await explore()).posts)).toEqual([id]);
});

it('[007-AC10] parts neither repeat nor miss a post, also when posts appear and disappear meanwhile', async () => {
  const saved = [];
  // some have the same time
  for (let i = 0; i < 26; i++) saved.push(await savedPost(boris.id, { createdAt: minutesAgo(1 + Math.floor(i / 3)) }));
  const newestFirst = saved.sort((a, b) => +b.createdAt - +a.createdAt || (a.id < b.id ? 1 : -1));

  const first = await explore();
  await savedPost(boris.id);
  await prisma.post.updateMany({ where: { id: { in: [newestFirst[11]!.id, newestFirst[13]!.id] } }, data: { deletedAt: new Date() } });
  const second = await explore(first.next);
  const third = await explore(second.next);

  expect(ids(first.posts)).toEqual(ids(newestFirst.slice(0, 12)));
  expect(ids([...second.posts, ...third.posts])).toEqual(ids(newestFirst.slice(12).filter((_post, i) => i !== 1)));
  expect(third.next).toBeNull();
});

it.each(['anything', '2026-99-99T10:00:00.000Z_01a2a98e-2c9d-7562-b2d7-cd435acf9afc'])('a wrong place, "%s", is refused', async (after) => {
  const res = await anna.get(`/api/explore?after=${after}`);

  expect([res.status, res.body.code]).toEqual([400, 'bad_request']);
});

it('[007-AC13] a guest gets no Explore', async () => {
  await savedPost(boris.id);

  const res = await request(app).get('/api/explore');

  expect([res.status, res.body]).toEqual([401, { code: 'login_required', message: expect.any(String) }]);
});

it('[007-AC14] an answer has what is on the screen: the author, the small first photo and how many there are', async () => {
  const { id, photos } = await savedPost(boris.id);
  await waitingPhotos(boris.id, 1, { postId: id, position: 1 });

  expect(await explore()).toEqual({
    posts: [{ id, author: boris.username, photo: expect.stringContaining(photos[0]!.smallKey), alt: '', photos: 2, isVideo: false }],
    next: null,
  });
});
