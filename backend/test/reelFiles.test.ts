import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import request from 'supertest';
import sharp from 'sharp';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAccount } from './helpers.js';
import { startStorage } from './storage.js';
import { clip, largest, makeVideo, ofWeight, openVideo, tooTall, tooWide, vp9, webm } from './videos/videos.js';

const storage = await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { deleteUnusedReelFiles } = await import('../src/services/reelFile.service.js');
const { newPerson } = await import('./posts.js');
const { hoursAgo, savedReel, waitingReelFile } = await import('./reels.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();
const megabyte = 1024 * 1024;
const picture = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: 'red' } });
const jpeg = await picture(90, 160).jpeg().toBuffer();

let anna: Awaited<ReturnType<typeof newPerson>>;

beforeEach(async () => {
  storage.files.clear();
  storage.refuses = false;
  storage.beforeDelete = async () => {};
  // files of other tests must not be cleaned here
  await prisma.reelFile.deleteMany();
  anna = await newPerson(app);
});

const sendFile = (body: Buffer | string, kind = 'video') =>
  request(app).post(`/api/reel-files?kind=${kind}`).set({ Cookie: anna.cookie, 'Content-Type': 'image/jpeg' }).send(body);

const savedFiles = () => prisma.reelFile.findMany({ where: { ownerId: anna.id } });

async function expectNothingSaved() {
  expect(storage.files.size).toBe(0);
  expect(await savedFiles()).toEqual([]);
}

it('[012-AC27] a guest cannot send a file', async () => {
  const res = await request(app).post('/api/reel-files?kind=video').set('Content-Type', 'video/mp4').send(clip);

  expect([res.status, res.body.code]).toEqual([401, 'login_required']);
  expect([storage.files.size, await prisma.reelFile.count()]).toEqual([0, 0]);
});

describe('[012-AC11] a wrong, long, heavy, large or damaged file is refused', () => {
  it.each([
    ['a WebM', 'type', async () => webm],
    ['a photo', 'type', async () => jpeg],
    ['a video of another codec', 'type', async () => vp9],
    ['a video that was cut off', 'broken', async () => clip.subarray(0, clip.length / 2)],
    ['wider than 720 px', 'size', async () => tooWide],
    ['higher than 1280 px', 'size', async () => tooTall],
    ['one byte over 10 MB', 'weight', async () => ofWeight(clip, 10 * megabyte + 1)],
    ['61 seconds', 'length', () => makeVideo(largest, { pictures: Array.from({ length: 61 }, () => 1) })],
  ])('%s', async (_name, reason, make) => {
    const res = await sendFile(await make());

    expect([res.status, res.body]).toEqual([422, { code: 'video_rejected', message: 'Video rejected', reason }]);
    await expectNothingSaved();
  });

  it.each([
    ['a video', 'type', async () => clip],
    ['a photo that was cut off', 'broken', async () => jpeg.subarray(0, jpeg.length / 2)],
    ['one byte over 10 MB', 'weight', async () => Buffer.concat([jpeg, Buffer.alloc(10 * megabyte + 1 - jpeg.length)])],
  ])('a cover: %s', async (_name, reason, make) => {
    const res = await sendFile(await make(), 'cover');

    expect([res.status, res.body]).toEqual([422, { code: 'photo_rejected', message: 'Photo rejected', reason }]);
    await expectNothingSaved();
  });

  it.each(['photo', 'sound', ''])('a file of the kind "%s"', async (kind) => {
    const res = await sendFile(jpeg, kind);

    expect([res.status, res.body.code]).toEqual([400, 'bad_request']);
    await expectNothingSaved();
  });

  it('60.9 seconds, 10 MB and 720 × 1280 px are accepted', async () => {
    const long = await makeVideo(largest, { pictures: [...Array.from({ length: 60 }, () => 1), 0.9] });

    expect((await sendFile(ofWeight(long, 10 * megabyte))).status).toBe(201);
  });

  it('a video that is wider than high is accepted', async () => {
    expect((await sendFile(await makeVideo(clip, { rotation: 90 }))).status).toBe(201);
  });

  it('another request is answered while a file is checked', async () => {
    const [video, account] = await Promise.all([sendFile(clip), getAccount(app, anna.cookie)]);

    expect([video.status, account.status]).toEqual([201, 200]);
  });
});

describe('[012-AC12] nothing of the camera and the place is kept', () => {
  it('a video is put together anew', async () => {
    const sent = await makeVideo(clip, { tags: { title: 'SecretTitle' } });
    expect(sent.includes('SecretTitle')).toBe(true);

    const res = await sendFile(sent);

    const [saved] = await savedFiles();
    expect([res.status, res.body]).toEqual([201, { id: saved!.id }]);
    expect(saved).toMatchObject({ kind: 'video', ready: true, postId: null, smallKey: null });
    const { body, type, cacheControl } = storage.files.get(saved!.fileKey)!;
    expect([type, cacheControl, body.includes('SecretTitle')]).toEqual(['video/mp4', 'private, max-age=900', false]);
    expect((await openVideo(body)).pictures.packets).toHaveLength(10);
  });

  it('a cover is created anew, with a small copy', async () => {
    const sent = await picture(1440, 2560).withExif({ IFD0: { Make: 'SecretCamera' } }).jpeg().toBuffer();
    expect(sent.includes('SecretCamera')).toBe(true);

    const res = await sendFile(sent, 'cover');

    const [saved] = await savedFiles();
    expect([res.status, res.body]).toEqual([201, { id: saved!.id }]);
    expect(saved).toMatchObject({ kind: 'photo', ready: true, postId: null, hasSound: false });
    const files = [saved!.fileKey, saved!.smallKey!].map((key) => storage.files.get(key)!);
    const sizes = await Promise.all(files.map(async ({ body }) => (({ width, height }) => `${width}x${height}`)(await sharp(body).metadata())));
    expect(sizes).toEqual(['1080x1920', '480x853']);
    expect(files.map(({ type, body }) => [type, body.includes('SecretCamera')])).toEqual([['image/jpeg', false], ['image/jpeg', false]]);
  });

  it('whether there is sound is read from the file', async () => {
    await sendFile(clip);
    await sendFile(largest);

    const files = await prisma.reelFile.findMany({ where: { ownerId: anna.id }, orderBy: { id: 'asc' } });
    expect((await openVideo(largest)).sound).toBeNull();
    expect(files.map(({ hasSound }) => hasSound)).toEqual([true, false]);
  });

  it('a video gets more time to reach the storage', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');

    await sendFile(clip);

    expect(timeout.mock.calls.flat().filter((wait) => wait >= 8_000)).toEqual([30_000]);
    timeout.mockRestore();
  });
});

describe('[012-AC13] no more than 60 files an hour', () => {
  const rows = (count: number, changes: object = {}) =>
    Array.from({ length: count }, () => ({ ownerId: anna.id, kind: 'video' as const, fileKey: randomUUID(), ready: true, ...changes }));

  it('the 61st is refused, whether the others got into a Reel or not', async () => {
    await savedReel(anna.id);
    await prisma.reelFile.createMany({ data: rows(57, { ready: false }) });
    expect((await sendFile(jpeg, 'cover')).status).toBe(201);
    storage.files.clear();

    const res = await sendFile(clip);

    expect([res.status, res.body.code]).toEqual([429, 'too_many_requests']);
    expect([storage.files.size, (await savedFiles()).length]).toEqual([0, 60]);
  });

  it('files sent more than an hour ago do not count', async () => {
    await prisma.reelFile.createMany({ data: rows(60, { createdAt: hoursAgo(1.1) }) });

    expect((await sendFile(clip)).status).toBe(201);
  });

  it('of 5 files sent at once after 58 only 2 are accepted', async () => {
    await prisma.reelFile.createMany({ data: rows(58) });

    const answers = await Promise.all(Array.from({ length: 5 }, () => sendFile(jpeg, 'cover')));

    expect(answers.map((res) => res.status).sort()).toEqual([201, 201, 429, 429, 429]);
  });
});

describe('[012-AC14] unused files are deleted', () => {
  type File = { id: string; fileKey: string; smallKey: string | null };
  const keysOf = ({ fileKey, smallKey }: File) => (smallKey ? [fileKey, smallKey] : [fileKey]);

  function put(file: File) {
    for (const key of keysOf(file)) storage.files.set(key, { body: jpeg, type: 'image/jpeg', cacheControl: '' });
    return file;
  }

  const oldFile = async (kind: 'photo' | 'video', changes: object = {}) =>
    put(await waitingReelFile(anna.id, kind, { createdAt: hoursAgo(6.1), ...changes }));

  // what is left of a file: the row, how many files
  const leftOf = async (file: File) => [
    await prisma.reelFile.count({ where: { id: file.id } }),
    keysOf(file).filter((key) => storage.files.has(key)).length,
  ];

  it('after 6 hours, a broken one too, but not while the window can still be open', async () => {
    const old = [await oldFile('video'), await oldFile('photo'), await oldFile('video', { ready: false })];
    const fresh = await oldFile('photo', { createdAt: hoursAgo(5.9) });

    await deleteUnusedReelFiles();

    expect(await Promise.all(old.map(leftOf))).toEqual([[0, 0], [0, 0], [0, 0]]);
    expect(await leftOf(fresh)).toEqual([1, 2]);
  });

  it('files of a Reel stay, of a deleted one too', async () => {
    const { video, cover } = await savedReel(anna.id, { deletedAt: hoursAgo(47) });
    await prisma.reelFile.updateMany({ data: { createdAt: hoursAgo(48) } });
    put(video);
    put(cover);

    await deleteUnusedReelFiles();

    expect([await leftOf(video), await leftOf(cover)]).toEqual([[1, 1], [1, 2]]);
  });

  it('it waits for the next time when the storage is down', async () => {
    const file = await oldFile('photo');
    storage.refuses = true;
    await expect(deleteUnusedReelFiles()).rejects.toThrow();
    expect(await leftOf(file)).toEqual([1, 2]);

    storage.refuses = false;
    await deleteUnusedReelFiles();

    expect(await leftOf(file)).toEqual([0, 0]);
  });

  it('a file is known to the database even when the storage did not take it', async () => {
    storage.refuses = true;

    const res = await sendFile(clip);

    expect([res.status, res.body.code]).toEqual([503, 'service_unavailable']);
    expect(await savedFiles()).toEqual([expect.objectContaining({ ready: false, postId: null })]);
  });

  it('a file stays when a Reel is taking it at the moment of the cleaning', async () => {
    const file = await oldFile('video');
    const { id: postId } = await prisma.post.create({ data: { authorId: anna.id, requestId: randomUUID(), kind: 'video', shape: 'portrait', caption: '' } });
    let cleaning: Promise<void>;

    await prisma.$transaction(async (tx) => {
      await tx.reelFile.update({ where: { id: file.id }, data: { postId } });
      cleaning = deleteUnusedReelFiles();
      // the cleaning has reached the file and waits for the Reel
      await setTimeout(200);
    });
    await cleaning!;

    expect(await leftOf(file)).toEqual([1, 1]);
    expect(await prisma.reelFile.findUnique({ where: { id: file.id } })).toMatchObject({ postId, ready: true });
  });

  it('when the server starts, too', async () => {
    const file = await oldFile('video');
    // any free port: the test only needs the start
    vi.stubEnv('PORT', String(20_000 + Math.floor(Math.random() * 20_000)));

    await import('../src/server.js');

    await vi.waitFor(async () => expect(await leftOf(file)).toEqual([0, 0]), 5_000);
  });
});
