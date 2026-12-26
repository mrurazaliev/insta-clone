import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { mixed, newPerson, savedPost } = await import('./posts.js');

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

it('[005-AC36] [004-AC24] the feed has the posts of everybody, my own first', async () => {
  const [boris, vera] = [await newPerson(app), await newPerson(app)];
  const middle = await savedPost(anna.id, { createdAt: minutesAgo(2) });
  const oldest = await savedPost(boris.id, { createdAt: minutesAgo(3) });
  const newest = await savedPost(vera.id, { createdAt: minutesAgo(1) });

  const res = await anna.get('/api/feed');

  expect(res.status).toBe(200);
  expect(res.body.next).toBeNull();
  expect(res.body.posts.map((post: { id: string; author: string; own: boolean }) => [post.id, post.author, post.own])).toEqual([
    [middle.id, anna.username, true],
    [newest.id, vera.username, false],
    [oldest.id, boris.username, false],
  ]);
});

const follow = (follower: { id: string }, followed: { id: string }) =>
  prisma.follow.create({ data: { followerId: follower.id, followedId: followed.id } });

it('[032-AC5] two of people I follow and mine, then one of a stranger, each from the newest', async () => {
  const [boris, vera] = [await newPerson(app), await newPerson(app)];
  await follow(anna, boris);
  // who follows me is not whom I follow
  await follow(vera, anna);
  const ofVera = [await savedPost(vera.id, { createdAt: minutesAgo(1) }), await savedPost(vera.id, { createdAt: minutesAgo(4) })];
  const ofBoris = [await savedPost(boris.id, { createdAt: minutesAgo(2) }), await savedPost(boris.id, { createdAt: minutesAgo(5) })];
  const own = await savedPost(anna.id, { createdAt: minutesAgo(3) });

  const res = await anna.get('/api/feed');

  expect(ids(res.body.posts)).toEqual(ids([ofBoris[0]!, own, ofVera[0]!, ofBoris[1]!, ofVera[1]!]));
});

it('[004-AC26] following and unfollowing change the order', async () => {
  const boris = await newPerson(app);
  const vera = await newPerson(app);
  const older = await savedPost(boris.id, { createdAt: minutesAgo(2) });
  const newer = await savedPost(vera.id, { createdAt: minutesAgo(1) });
  const order = async () => ids((await anna.get('/api/feed')).body.posts);
  expect(await order()).toEqual([newer.id, older.id]);

  await request(app).put(`/api/profiles/${boris.username}/follow`).set('Cookie', anna.cookie);
  expect(await order()).toEqual([older.id, newer.id]);

  await anna.delete(`/api/profiles/${boris.username}/follow`);
  expect(await order()).toEqual([newer.id, older.id]);
});

// how many posts are of people I follow: none, few, so that they end in some part, or all
it.each([0, 1, 4, 7, 10, 13, 20, 24])('[004-AC25] [032-AC5] [032-AC6] parts go on with the turns and neither repeat nor miss a post, with %i', async (followed) => {
  const [boris, vera] = [await newPerson(app), await newPerson(app)];
  await follow(anna, boris);
  const first = [];
  const rest = [];
  // the rest is newer, so the time alone would give another order
  for (let i = 0; i < followed; i++) first.push(await savedPost(boris.id, { createdAt: minutesAgo(100 + i) }));
  for (let i = 0; i < 24 - followed; i++) rest.push(await savedPost(vera.id, { createdAt: minutesAgo(1 + i) }));

  const parts = [(await anna.get('/api/feed')).body];
  while (parts.at(-1).next) parts.push((await partAfter(parts.at(-1).next)).body);

  expect(parts.map(({ posts }) => posts.length)).toEqual([10, 10, 4]);
  expect(ids(parts.flatMap(({ posts }) => posts))).toEqual(ids(mixed(first, rest)));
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

  it('[032-AC6] when they appear in both queues', async () => {
    const boris = await newPerson(app);
    const [mine, others]: { id: string }[][] = [[], []];
    for (let i = 0; i < 12; i++) {
      mine!.push(await savedPost(anna.id, { createdAt: minutesAgo(i + 1) }));
      others!.push(await savedPost(boris.id, { createdAt: minutesAgo(i + 1) }));
    }
    const parts = [(await anna.get('/api/feed')).body];
    while (parts.at(-1).next) {
      await savedPost(anna.id);
      await savedPost(boris.id);
      parts.push((await partAfter(parts.at(-1).next)).body);
    }

    expect(ids(parts.flatMap(({ posts }) => posts))).toEqual(ids(mixed(mine!, others!)));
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

const someId = '01a2a98e-2c9d-7562-b2d7-cd435acf9afc';

it.each([
  '',
  'anything',
  '0_2026-12-24T10:00:00.000Z',
  `0_2026-99-99T10:00:00.000Z_${someId}__`,
  '0___2026-12-24T10:00:00.000Z_%00',
  // half a place, no turn, and made-up ones
  `0__${someId}__`,
  `2026-12-24T10:00:00.000Z_${someId}__`,
  `3_2026-12-24T10:00:00.000Z_${someId}__`,
  `_2026-12-24T10:00:00.000Z_${someId}__`,
])(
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
