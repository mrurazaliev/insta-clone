import { randomUUID } from 'node:crypto';
import { createServer, type AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

const storage = await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { deleteUnusedPhotos } = await import('../src/services/photo.service.js');
const { newPerson, savedPost, waitingPhotos } = await import('./posts.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Awaited<ReturnType<typeof newPerson>>;

beforeEach(async () => {
  storage.files.clear();
  storage.refuses = false;
  storage.beforeDelete = async () => {};
  // photos of other tests must not be cleaned here
  await prisma.photo.deleteMany();
  anna = await newPerson(app);
});

afterEach(() => {
  vi.useRealTimers();
});

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60_000);

type Photo = { id: string; fileKey: string; smallKey: string };

function putFiles(photos: Photo[]) {
  for (const key of photos.flatMap(({ fileKey, smallKey }) => [fileKey, smallKey])) {
    storage.files.set(key, { body: Buffer.from('a photo'), type: 'image/jpeg', cacheControl: '' });
  }
}

async function oldPhoto(changes: { ready?: boolean } = {}) {
  const photos = await waitingPhotos(anna.id, 1, { createdAt: hoursAgo(6.1), ...changes });
  putFiles(photos);
  return photos[0]!;
}

// what is left of a photo: the row and the number of files
async function leftOf({ id, fileKey, smallKey }: Photo) {
  const rows = await prisma.photo.count({ where: { id } });
  return { rows, files: [fileKey, smallKey].filter((key) => storage.files.has(key)).length };
}

const everything = { rows: 1, files: 2 };
const nothing = { rows: 0, files: 0 };

describe('[005-AC24] a photo that did not get into a post is deleted', () => {
  it('after 6 hours, with both files', async () => {
    const photo = await oldPhoto();

    await deleteUnusedPhotos();

    expect(await leftOf(photo)).toEqual(nothing);
  });

  it('when its saving broke off: with one file or none', async () => {
    const [half, none] = [await oldPhoto({ ready: false }), await oldPhoto({ ready: false })];
    for (const key of [half.smallKey, none.fileKey, none.smallKey]) storage.files.delete(key);

    await deleteUnusedPhotos();

    expect([await leftOf(half), await leftOf(none)]).toEqual([nothing, nothing]);
  });

  it('but not while a window with it can still be open', async () => {
    const photos = await waitingPhotos(anna.id, 1, { createdAt: hoursAgo(5.9) });
    putFiles(photos);

    await deleteUnusedPhotos();

    expect(await leftOf(photos[0]!)).toEqual(everything);
    const body = { requestId: randomUUID(), shape: 'square', caption: '', photos: [photos[0]!.id] };
    expect((await anna.post('/api/posts', body)).status).toBe(201);
  });

  it('when the storage is down, the next time', async () => {
    const photo = await oldPhoto();
    storage.refuses = true;
    await expect(deleteUnusedPhotos()).rejects.toThrow();
    // the database still knows the files
    expect(await leftOf(photo)).toEqual(everything);

    storage.refuses = false;
    await deleteUnusedPhotos();

    expect(await leftOf(photo)).toEqual(nothing);
  });

  it('when the server starts, and then every hour, even if the first time failed', async () => {
    const port = await freePort();
    vi.stubEnv('PORT', String(port));
    vi.useFakeTimers({ toFake: ['setInterval'] });
    const first = await oldPhoto();
    storage.refuses = true;

    await import('../src/server.js');

    // it was tried: the photo cannot join a post any more
    await vi.waitFor(async () => expect(await prisma.photo.count({ where: { id: first.id, ready: false } })).toBe(1));
    await vi.waitFor(async () => expect((await fetch(`http://127.0.0.1:${port}/api/health`)).status).toBe(200));
    storage.refuses = false;
    const second = await oldPhoto();
    vi.advanceTimersByTime(59 * 60_000);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(await leftOf(second)).toEqual(everything);

    vi.advanceTimersByTime(60_000);

    await vi.waitFor(async () => expect([await leftOf(first), await leftOf(second)]).toEqual([nothing, nothing]));
  });
});

it('[005-AC83] photos of a post stay, however old it is, and when it was deleted too', async () => {
  const posts = [
    await savedPost(anna.id, { createdAt: hoursAgo(48) }),
    await savedPost(anna.id, { createdAt: hoursAgo(48), deletedAt: hoursAgo(24) }),
  ];
  const photos = posts.flatMap((post) => post.photos);
  putFiles(photos);
  await prisma.photo.updateMany({ where: { ownerId: anna.id }, data: { createdAt: hoursAgo(48) } });

  await deleteUnusedPhotos();

  expect(await Promise.all(photos.map(leftOf))).toEqual([everything, everything]);
});

describe('[005-AC87] the window learns that its photos are gone', () => {
  const publish = (id: string) => anna.post('/api/posts', { requestId: randomUUID(), shape: 'square', caption: '', photos: [id] });

  it('when they were deleted before the post', async () => {
    const { id } = await oldPhoto();
    await deleteUnusedPhotos();

    const res = await publish(id);

    expect([res.status, res.body.code]).toEqual([409, 'photos_missing']);
  });

  it('when the post comes while they are being deleted', async () => {
    const photo = await oldPhoto();
    const codes: string[] = [];
    storage.beforeDelete = async () => void codes.push((await publish(photo.id)).body.code);

    await deleteUnusedPhotos();

    expect(codes).toEqual(['photos_missing', 'photos_missing']);
    expect(await leftOf(photo)).toEqual(nothing);
  });
});

// The server listens on the port of its settings, and 4000 can be taken by the developer.
async function freePort() {
  const server = createServer().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}
