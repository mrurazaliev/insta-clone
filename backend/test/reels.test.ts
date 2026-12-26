import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost } = await import('./posts.js');
const { hoursAgo, savedReel, waitingReelFile } = await import('./reels.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Awaited<ReturnType<typeof newPerson>>;
let boris: Awaited<ReturnType<typeof newPerson>>;

beforeEach(async () => {
  // everybody sees the Reels of everybody, so those of other tests must not be there
  await prisma.post.deleteMany();
  anna = await newPerson(app);
  boris = await newPerson(app);
});

const follow = (person: typeof anna, followed: typeof anna) => person.put(`/api/profiles/${followed.username}/follow`);
const minutesAgo = (minutes: number) => hoursAgo(minutes / 60);
const ids = (posts: { id: string }[]) => posts.map(({ id }) => id);
const read = async (person: typeof anna, path: string, after?: string | null) =>
  (await person.get(after ? `${path}?after=${encodeURIComponent(after)}` : path)).body;

// the body of a request that is accepted
async function goodBody(changes: object = {}) {
  const [video, cover] = [await waitingReelFile(anna.id, 'video', { hasSound: true }), await waitingReelFile(anna.id, 'photo')];
  return { requestId: randomUUID(), video: video.id, cover: cover.id, caption: 'Hello', ...changes };
}

const reelsOf = (authorId: string) => prisma.post.findMany({ where: { authorId }, include: { reelFiles: { orderBy: { kind: 'asc' } } } });

describe('[012-AC6] a Reel is published by the one whose session it is', () => {
  it('with its video, cover and caption', async () => {
    const body = await goodBody({ caption: '  Hello \n', author: boris.username, authorId: boris.id });

    const res = await anna.post('/api/reels', body);

    expect(res.status).toBe(201);
    const [reel] = await reelsOf(anna.id);
    const [cover, video] = reel!.reelFiles;
    expect([cover!.id, video!.id, reel!.kind]).toEqual([body.cover, body.video, 'video']);
    expect(res.body).toEqual({
      id: reel!.id,
      author: anna.username,
      authorAvatar: null,
      own: true,
      shape: 'portrait',
      caption: 'Hello',
      createdAt: reel!.createdAt.toISOString(),
      likes: 0,
      liked: false,
      comments: 0,
      reposts: 0,
      reposted: false,
      saved: false,
      isEdited: false,
      isAi: false,
      alts: [],
      photos: [expect.stringContaining(cover!.fileKey)],
      videos: [null],
      video: { link: expect.stringContaining(video!.fileKey), hasSound: true },
    });
    expect((await boris.get('/api/feed')).body.posts).toEqual([]);
  });

  it('a video without sound says so, the caption can be empty', async () => {
    const { id } = await waitingReelFile(anna.id, 'video');

    const res = await anna.post('/api/reels', await goodBody({ video: id, caption: ' ' }));

    expect([res.status, res.body.caption, res.body.video.hasSound]).toEqual([201, '', false]);
  });

  it.each([
    ['no video', { video: undefined }],
    ['no cover', { cover: undefined }],
    ['no number of the sending', { requestId: undefined }],
    ['a video that is not an id', { video: 'x' }],
    ['a caption of 2201 characters', { caption: 'a'.repeat(2201) }],
  ])('not with %s', async (_name, changes) => {
    const res = await anna.post('/api/reels', await goodBody(changes));

    expect([res.status, res.body.code, await reelsOf(anna.id)]).toEqual([400, 'bad_request', []]);
  });
});

describe('[012-AC8] a repeat makes no second Reel', () => {
  it('the same request again gives the Reel that is there', async () => {
    const body = await goodBody();

    const [first, second] = [await anna.post('/api/reels', body), await anna.post('/api/reels', body)];

    expect([first.status, second.status, second.body.id]).toEqual([201, 200, first.body.id]);
    expect(await reelsOf(anna.id)).toHaveLength(1);
  });

  it('two at once make one', async () => {
    const body = await goodBody();

    const answers = await Promise.all([anna.post('/api/reels', body), anna.post('/api/reels', body)]);

    expect(answers.map(({ status }) => status).sort()).toEqual([200, 201]);
    expect(await reelsOf(anna.id)).toHaveLength(1);
  });

  it('a deleted one does not come back', async () => {
    const body = await goodBody();
    const { id } = (await anna.post('/api/reels', body)).body;
    await anna.delete(`/api/posts/${id}`);

    expect((await anna.post('/api/reels', body)).status).toBe(404);
  });
});

describe('[012-AC13] files of others, used files and the limits', () => {
  it.each([
    ['a video of somebody else', async () => ({ video: (await waitingReelFile(boris.id, 'video')).id })],
    ['a cover of somebody else', async () => ({ cover: (await waitingReelFile(boris.id, 'photo')).id })],
    ['a video that is not saved yet', async () => ({ video: (await waitingReelFile(anna.id, 'video', { ready: false })).id })],
    ['a used video', async () => ({ video: (await savedReel(anna.id, { createdAt: hoursAgo(2) })).video.id })],
    ['a used cover', async () => ({ cover: (await savedReel(anna.id, { createdAt: hoursAgo(2) })).cover.id })],
    ['a cover instead of the video', async () => ({ video: (await waitingReelFile(anna.id, 'photo')).id })],
    ['a video instead of the cover', async () => ({ cover: (await waitingReelFile(anna.id, 'video')).id })],
    ['a file that does not exist', async () => ({ video: randomUUID() })],
  ])('%s', async (_name, changes) => {
    const body = await goodBody(await changes());
    const before = await prisma.post.count();

    const res = await anna.post('/api/reels', body);

    expect([res.status, res.body.code, await prisma.post.count()]).toEqual([409, 'files_missing', before]);
    // the good file of the pair still waits
    const files = await prisma.reelFile.findMany({ where: { ownerId: anna.id, ready: true, postId: null } });
    expect(files.length).toBeGreaterThan(0);
  });

  it('20 posts and Reels an hour together, deleted ones count too', async () => {
    for (let i = 0; i < 10; i++) await savedPost(anna.id, i === 0 ? { deletedAt: new Date() } : {});
    for (let i = 0; i < 9; i++) await savedReel(anna.id);

    const [last, over] = [await anna.post('/api/reels', await goodBody()), await anna.post('/api/reels', await goodBody())];

    expect([last.status, over.status, over.body.code]).toEqual([201, 429, 'too_many_requests']);
  });
});

describe('[012-AC19] parts neither repeat nor miss a Reel', () => {
  it('all Reels, mine too, the newest first, 5 at a time, without posts and deleted ones', async () => {
    const reels = [];
    for (let i = 0; i < 7; i++) reels.unshift(await savedReel(i % 2 ? anna.id : boris.id, { createdAt: minutesAgo(20 - i) }));
    await savedPost(boris.id);
    await savedReel(boris.id, { deletedAt: new Date() });

    const first = await read(anna, '/api/reels');
    // one appears and one disappears between the parts
    await savedReel(boris.id);
    await boris.delete(`/api/posts/${reels[2]!.id}`);
    const second = await read(anna, '/api/reels', first.next);

    expect([ids(first.posts), ids(second.posts), second.next]).toEqual([ids(reels.slice(0, 5)), ids(reels.slice(5)), null]);
    expect(first.posts[0].video.link).toContain(reels[0]!.video.fileKey);
  });

  it('Reels of one moment do not get lost', async () => {
    const createdAt = minutesAgo(1);
    for (let i = 0; i < 6; i++) await savedReel(boris.id, { createdAt });

    const first = await read(anna, '/api/reels');
    const second = await read(anna, '/api/reels', first.next);

    expect(new Set(ids([...first.posts, ...second.posts])).size).toBe(6);
  });

  it('there are none, and a wrong place', async () => {
    expect(await read(anna, '/api/reels')).toEqual({ posts: [], next: null });
    expect((await anna.get('/api/reels?after=anything')).status).toBe(400);
  });
});

it('[012-AC22] Reels of those I follow and mine are in the feed, others are not, nor in Explore', async () => {
  const stranger = await newPerson(app);
  await follow(anna, boris);
  const theirs = await savedReel(boris.id, { createdAt: minutesAgo(3) });
  const post = await savedPost(boris.id, { createdAt: minutesAgo(2) });
  const mine = await savedReel(anna.id, { createdAt: minutesAgo(1) });
  await savedReel(stranger.id);
  const postOfStranger = await savedPost(stranger.id);

  const feed = await read(anna, '/api/feed');

  expect(ids(feed.posts)).toEqual([mine.id, post.id, postOfStranger.id, theirs.id]);
  expect(feed.posts.map(({ video }: { video: object | null }) => video !== null)).toEqual([true, false, false, true]);
  expect(ids((await read(anna, '/api/explore')).posts)).toEqual([postOfStranger.id]);
});

it('[012-AC23] the cover is in the grid, and the Reel is in the number', async () => {
  const post = await savedPost(boris.id, { createdAt: minutesAgo(1) });
  const reel = await savedReel(boris.id);

  expect((await read(anna, `/api/profiles/${boris.username}/posts`)).posts).toEqual([
    { id: reel.id, photo: expect.stringContaining(reel.cover.smallKey!), alt: '', photos: 1, isVideo: true },
    { id: post.id, photo: expect.stringContaining(post.photos[0]!.smallKey), alt: '', photos: 1, isVideo: false },
  ]);
  expect((await read(anna, `/api/profiles/${boris.username}`)).posts).toBe(2);
});

it('[012-AC25] the caption changes, a deleted Reel is kept with its files', async () => {
  const { id } = await savedReel(anna.id);

  const changed = await anna.patch(`/api/posts/${id}`, { caption: 'new' });
  expect([changed.status, changed.body.caption, changed.body.video.hasSound]).toEqual([200, 'new', true]);
  expect([(await boris.patch(`/api/posts/${id}`, { caption: 'x' })).status, (await boris.delete(`/api/posts/${id}`)).status]).toEqual([403, 403]);

  expect((await anna.delete(`/api/posts/${id}`)).status).toBe(204);

  expect((await anna.get(`/api/posts/${id}`)).status).toBe(404);
  expect((await read(anna, '/api/reels')).posts).toEqual([]);
  expect((await read(anna, '/api/feed')).posts).toEqual([]);
  expect((await read(anna, `/api/profiles/${anna.username}/posts`)).posts).toEqual([]);
  expect((await reelsOf(anna.id))[0]).toMatchObject({ deletedAt: expect.any(Date), reelFiles: [{ ready: true }, { ready: true }] });
});

it('likes and comments of a Reel are those of a post', async () => {
  const { id } = await savedReel(boris.id);

  expect((await anna.put(`/api/posts/${id}/like`)).status).toBeLessThan(300);
  expect((await anna.post(`/api/posts/${id}/comments`, { requestId: randomUUID(), text: 'nice' })).status).toBe(201);

  expect((await read(anna, '/api/reels')).posts[0]).toMatchObject({ likes: 1, liked: true, comments: 1 });
});

describe('[012-AC27] a guest is refused, nothing private in the answers', () => {
  it('a guest', async () => {
    const { id } = await savedReel(boris.id);

    const answers = await Promise.all([
      request(app).get('/api/reels'),
      request(app).get(`/api/posts/${id}`),
      request(app).post('/api/reels').send(await goodBody()),
    ]);

    expect(answers.map(({ status, body }) => [status, Object.keys(body)])).toEqual(Array(3).fill([401, ['code', 'message']]));
  });

  it('no ids of accounts, and keys only inside the links', async () => {
    const { video, cover } = await savedReel(boris.id);

    const text = JSON.stringify([await read(anna, '/api/reels'), await read(anna, `/api/profiles/${boris.username}/posts`)]);

    const withoutLinks = text.replaceAll(/"http[^"]*"/g, '""');
    expect([boris.id, video.id, video.fileKey, cover.fileKey, cover.smallKey!].filter((secret) => withoutLinks.includes(secret))).toEqual([]);
  });
});
