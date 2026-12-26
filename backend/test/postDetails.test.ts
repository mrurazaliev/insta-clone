import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost, waitingPhotos } = await import('./posts.js');
const { savedReel, waitingReelFile } = await import('./reels.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Awaited<ReturnType<typeof newPerson>>;
let boris: typeof anna;

beforeEach(async () => {
  anna = await newPerson(app);
  boris = await newPerson(app);
});

const seenBy = async (person: typeof anna, id: string) => (await person.get(`/api/posts/${id}`)).body;
const inDatabase = (id: string) =>
  prisma.post.findUniqueOrThrow({ where: { id }, include: { photos: { orderBy: { position: 'asc' } } } });

const newPost = async (changes: object = {}, count = 1) => {
  const photos = (await waitingPhotos(anna.id, count)).map(({ id }) => id);
  return { requestId: randomUUID(), shape: 'square', caption: 'a caption', photos, ...changes };
};

describe('«Edited»', () => {
  it.each([{ caption: 'better' }, { isAi: true }, { caption: 'better', isAi: true }])('[018-AC6] everybody sees it after %o', async (change) => {
    const { id } = await savedPost(anna.id);
    expect(await seenBy(boris, id)).toMatchObject({ isEdited: false });

    const res = await anna.patch(`/api/posts/${id}`, change);

    expect([res.status, res.body]).toEqual([200, expect.objectContaining({ ...change, isEdited: true })]);
    expect(await seenBy(boris, id)).toMatchObject({ ...change, isEdited: true });
    expect((await boris.get('/api/feed')).body.posts[0]).toMatchObject({ id, isEdited: true });
  });

  it('[018-AC6] it stays when the old caption is written again', async () => {
    const { id } = await savedPost(anna.id);
    await anna.patch(`/api/posts/${id}`, { caption: 'better' });

    expect((await anna.patch(`/api/posts/${id}`, { caption: 'a caption' })).body.isEdited).toBe(true);
    expect((await anna.patch(`/api/posts/${id}`, { caption: 'a caption' })).body.isEdited).toBe(true);
  });

  it.each([{ caption: ' a caption\n' }, { isAi: false }, { alts: ['a cat'] }, {}])('[018-AC7] %o does not put it', async (change) => {
    const { id } = await savedPost(anna.id);

    expect((await anna.patch(`/api/posts/${id}`, change)).body.isEdited).toBe(false);
    expect((await inDatabase(id)).editedAt).toBeNull();
  });
});

describe('the mark «AI content»', () => {
  it('[018-AC8] is off when nothing is said, and is put on a new post', async () => {
    const plain = (await anna.post('/api/posts', await newPost())).body;
    const marked = (await anna.post('/api/posts', await newPost({ isAi: true }))).body;

    expect([plain.isAi, marked.isAi]).toEqual([false, true]);
    expect(await seenBy(boris, marked.id)).toMatchObject({ isAi: true, isEdited: false });
  });

  it('[018-AC8] is put on a new Reel, and taken off a saved one', async () => {
    const video = await waitingReelFile(anna.id, 'video');
    const cover = await waitingReelFile(anna.id, 'photo');
    const made = await anna.post('/api/reels', { requestId: randomUUID(), video: video.id, cover: cover.id, caption: '', isAi: true });
    expect([made.status, made.body.isAi]).toEqual([201, true]);

    await anna.patch(`/api/posts/${made.body.id}`, { isAi: false });
    expect(await seenBy(boris, made.body.id)).toMatchObject({ isAi: false, isEdited: true });
  });

  it('[018-AC8] a change of the caption alone leaves it', async () => {
    const { id } = await savedPost(anna.id, { isAi: true });

    expect((await anna.patch(`/api/posts/${id}`, { caption: 'better' })).body.isAi).toBe(true);
  });
});

describe('the alternative text', () => {
  it('[018-AC9] each photo keeps its own, whatever the order they were sent in', async () => {
    const body = await newPost({ alts: ['  a cat\r\non a wall ', '', 'a dog'] }, 3);

    const { id, alts } = (await anna.post('/api/posts', body)).body;

    expect(alts).toEqual(['a cat\non a wall', '', 'a dog']);
    expect((await inDatabase(id)).photos.map((photo) => [photo.id, photo.alt])).toEqual(body.photos.map((photo, i) => [photo, alts[i]]));
  });

  it('[018-AC9] is changed after publishing, and taken away', async () => {
    const { id } = await savedPost(anna.id);
    await waitingPhotos(anna.id, 1, { postId: id, position: 1, alt: 'a dog' });

    expect((await anna.patch(`/api/posts/${id}`, { alts: ['a cat', ''] })).body.alts).toEqual(['a cat', '']);
    expect(await seenBy(boris, id)).toMatchObject({ alts: ['a cat', ''] });
  });

  it('[018-AC10] a grid has the one of the first photo, and none for a Reel', async () => {
    const { id } = await savedPost(anna.id);
    await savedReel(anna.id);
    await anna.patch(`/api/posts/${id}`, { alts: ['a cat'] });

    const { posts } = (await boris.get(`/api/profiles/${anna.username}/posts`)).body;
    expect(posts.map(({ alt }: { alt: string }) => alt)).toEqual(['', 'a cat']);
  });

  it('[018-AC11] 500 characters are saved, 501 are refused', async () => {
    const { id } = await savedPost(anna.id);
    const longest = '😀'.repeat(500);

    expect((await anna.patch(`/api/posts/${id}`, { alts: [longest] })).body.alts).toEqual([longest]);
    expect((await anna.patch(`/api/posts/${id}`, { alts: [`${longest}!`] })).status).toBe(400);
    expect((await anna.post('/api/posts', await newPost({ alts: [`${longest}!`] }))).status).toBe(400);
    expect((await inDatabase(id)).photos[0]!.alt).toBe(longest);
  });

  it('[018-AC11] another number of texts than photos is refused, and nothing is changed', async () => {
    const { id } = await savedPost(anna.id);
    const reel = await savedReel(anna.id);

    expect((await anna.patch(`/api/posts/${id}`, { caption: 'better', alts: ['a cat', 'a dog'] })).status).toBe(400);
    expect((await anna.patch(`/api/posts/${reel.id}`, { alts: ['a cat'] })).status).toBe(400);
    expect((await anna.post('/api/posts', await newPost({ alts: [] }))).status).toBe(400);
    expect(await seenBy(anna, id)).toMatchObject({ caption: 'a caption', alts: [''] });
  });
});

it('[018-AC12] nobody but the author changes the mark, the texts or the caption', async () => {
  const { id } = await savedPost(anna.id);
  const before = await inDatabase(id);
  const change = { caption: 'foreign', isAi: true, alts: ['foreign'] };

  expect((await boris.patch(`/api/posts/${id}`, change)).status).toBe(403);
  expect((await request(app).patch(`/api/posts/${id}`).send(change)).status).toBe(401);
  expect(await inDatabase(id)).toEqual(before);
});
