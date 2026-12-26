import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

const storage = await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost, waitingPhotos } = await import('./posts.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Awaited<ReturnType<typeof newPerson>>;
let boris: typeof anna;

beforeEach(async () => {
  anna = await newPerson(app);
  boris = await newPerson(app);
});

const inDatabase = (id: string) =>
  prisma.post.findUniqueOrThrow({ where: { id }, include: { photos: { orderBy: { position: 'asc' } } } });
const feedIds = async (person: typeof anna) => (await person.get('/api/feed')).body.posts.map(({ id }: { id: string }) => id);

describe('the caption is changed', () => {
  it('[005-AC82] the date of the post and its place in the feed stay', async () => {
    const post = await savedPost(anna.id);
    const newer = await savedPost(boris.id);

    const res = await anna.patch(`/api/posts/${post.id}`, { caption: 'new' });

    expect([res.status, res.body.id, res.body.caption, res.body.createdAt]).toEqual([200, post.id, 'new', post.createdAt.toISOString()]);
    expect((await feedIds(boris)).slice(0, 2)).toEqual([newer.id, post.id]);
    expect((await boris.get(`/api/posts/${post.id}`)).body.caption).toBe('new');
  });

  it('[005-AC90] its edges are trimmed, the lines inside stay', async () => {
    const { id } = await savedPost(anna.id);

    const res = await anna.patch(`/api/posts/${id}`, { caption: ' \r\none\r\n\r\ntwo\n ' });

    expect(res.body.caption).toBe('one\n\ntwo');
  });

  it('it can be taken away', async () => {
    const { id } = await savedPost(anna.id);

    expect((await anna.patch(`/api/posts/${id}`, { caption: '  ' })).body.caption).toBe('');
  });

  it('[005-AC76] 2200 characters are saved, 2201 are refused', async () => {
    const { id } = await savedPost(anna.id);
    const longest = 'я'.repeat(2200);

    expect((await anna.patch(`/api/posts/${id}`, { caption: longest })).body.caption).toBe(longest);
    const res = await anna.patch(`/api/posts/${id}`, { caption: `${longest}!` });

    expect([res.status, res.body.code]).toEqual([400, 'bad_request']);
    expect((await inDatabase(id)).caption).toBe(longest);
  });

  it('nothing else in the request changes the post', async () => {
    const post = await savedPost(anna.id);

    await anna.patch(`/api/posts/${post.id}`, { caption: 'new', shape: 'portrait', authorId: boris.id, createdAt: '2020-01-01T00:00:00Z' });

    expect(await inDatabase(post.id)).toEqual({ ...post, caption: 'new', editedAt: expect.any(Date), photos: [expect.objectContaining(post.photos[0]!)] });
  });
});

describe('the post is deleted', () => {
  it('[005-AC62] nobody gets it or links to its photos, its author too', async () => {
    const { id } = await savedPost(anna.id);

    const res = await anna.delete(`/api/posts/${id}`);

    expect([res.status, res.text]).toEqual([204, '']);
    for (const person of [anna, boris]) {
      expect((await person.get(`/api/posts/${id}`)).status).toBe(404);
      expect(await feedIds(person)).not.toContain(id);
    }
  });

  it('[005-AC83] the post, the caption, the photos in their order and the files stay for the archive', async () => {
    const { id } = await savedPost(anna.id, { caption: 'keep me' });
    await waitingPhotos(anna.id, 1, { postId: id, position: 1 });
    const before = await inDatabase(id);
    const keys = before.photos.flatMap(({ fileKey, smallKey }) => [fileKey, smallKey]);
    for (const key of keys) storage.files.set(key, { body: Buffer.from('a photo'), type: 'image/jpeg', cacheControl: '' });
    const start = Date.now();

    await anna.delete(`/api/posts/${id}`);

    const after = await inDatabase(id);
    expect(after).toEqual({ ...before, deletedAt: expect.any(Date) });
    expect(after.deletedAt!.getTime()).toBeGreaterThanOrEqual(start);
    expect(keys.every((key) => storage.files.has(key))).toBe(true);
  });

  it('[005-AC64] in another tab: its caption cannot be changed, deleting it again is not an error', async () => {
    const { id } = await savedPost(anna.id);
    await anna.delete(`/api/posts/${id}`);
    const deleted = await inDatabase(id);

    const change = await anna.patch(`/api/posts/${id}`, { caption: 'late' });
    const again = await anna.delete(`/api/posts/${id}`);

    expect([change.status, change.body.code, again.status]).toEqual([404, 'not_found', 204]);
    expect(await inDatabase(id)).toEqual(deleted);
  });
});

const changes = {
  patch: (person: typeof anna, id: string) => person.patch(`/api/posts/${id}`, { caption: 'foreign' }),
  delete: (person: typeof anna, id: string) => person.delete(`/api/posts/${id}`),
};

describe.each(['patch', 'delete'] as const)('[005-AC65] %s of a post of somebody else', (method) => {
  it('is forbidden and changes nothing', async () => {
    const { id } = await savedPost(anna.id);
    const before = await inDatabase(id);

    const res = await changes[method](boris, id);

    expect([res.status, res.body.code]).toEqual([403, 'forbidden']);
    expect(await inDatabase(id)).toEqual(before);
  });

  it('that this person cannot see is «not found»', async () => {
    const { id } = await savedPost(anna.id, { deletedAt: new Date() });
    const before = await inDatabase(id);

    const answers = [];
    for (const address of [id, randomUUID(), 'anything', '%00']) answers.push(await changes[method](boris, address));

    expect(answers.map((res) => [res.status, res.body.code])).toEqual(Array(4).fill([404, 'not_found']));
    expect(await inDatabase(id)).toEqual(before);
  });
});

it.each(['patch', 'delete'] as const)('[005-AC66] a guest cannot %s a post', async (method) => {
  const { id } = await savedPost(anna.id);
  const before = await inDatabase(id);

  const res = await request(app)[method](`/api/posts/${id}`).send({ caption: 'guest' });

  expect([res.status, res.body.code]).toEqual([401, 'login_required']);
  expect(await inDatabase(id)).toEqual(before);
});
