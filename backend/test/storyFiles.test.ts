import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import request from 'supertest';
import sharp from 'sharp';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAccount, signUp } from './helpers.js';
import { startStorage } from './storage.js';
import { clip, largest, makeVideo, ofWeight, openVideo, tooWide, webm } from './videos/videos.js';

const storage = await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { deleteUnusedStoryFiles } = await import('../src/services/storyFile.service.js');
const { deleteStories, hoursAgo, savedStory, waitingFile } = await import('./stories.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();
const megabyte = 1024 * 1024;
const picture = (width: number, height: number, background = 'red') =>
  sharp({ create: { width, height, channels: 3, background } });
const jpeg = await picture(100, 100).jpeg().toBuffer();

let cookie: string;
let ownerId: string;

beforeEach(async () => {
  storage.files.clear();
  storage.refuses = false;
  storage.beforeDelete = async () => {};
  await deleteStories();
  const account = await signUp(app);
  cookie = account.cookie;
  ({ id: ownerId } = await prisma.account.findUniqueOrThrow({ where: { username: account.body.username } }));
});

const sendFile = (body: Buffer | string, kind = 'photo') =>
  request(app).post(`/api/story-files?kind=${kind}`).set({ Cookie: cookie, 'Content-Type': 'image/jpeg' }).send(body);

const createStory = (file: string) =>
  request(app).post('/api/stories').set('Cookie', cookie).send({ requestId: randomUUID(), file, color: '#102030', mentions: [] });

const savedFiles = () => prisma.storyFile.findMany({ where: { ownerId } });

async function expectNothingSaved() {
  expect(storage.files.size).toBe(0);
  expect(await savedFiles()).toEqual([]);
}

// the photo in the storage after it was sent
async function recreated(file: Buffer) {
  expect((await sendFile(file)).status).toBe(201);
  const [saved] = await savedFiles();
  return storage.files.get(saved!.fileKey)!;
}

it('[010-AC99] a guest cannot send a file', async () => {
  const res = await request(app).post('/api/story-files?kind=photo').set('Content-Type', 'image/jpeg').send(jpeg);

  expect([res.status, res.body.code]).toEqual([401, 'login_required']);
  expect([storage.files.size, await prisma.storyFile.count()]).toEqual([0, 0]);
});

describe('[010-AC39] what is not a photo or a video is refused and not saved', () => {
  it.each([
    ['a GIF', 'type', () => picture(9, 9).gif().toBuffer()],
    ['an SVG', 'type', async () => '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'],
    ['a page', 'type', async () => '<!doctype html><script>alert(1)</script>'],
    ['a text', 'type', async () => 'not a photo'],
    ['a photo that was cut off', 'broken', async () => jpeg.subarray(0, jpeg.length / 2)],
  ])('%s that is called a JPEG', async (_name, reason, make) => {
    const res = await sendFile(await make());

    expect([res.status, res.body]).toEqual([422, { code: 'photo_rejected', message: 'Photo rejected', reason }]);
    await expectNothingSaved();
  });

  it.each([
    ['a WebM', 'type', async () => webm],
    ['a photo', 'type', async () => jpeg],
    ['a video that was cut off', 'broken', async () => clip.subarray(0, clip.length / 2)],
  ])('%s that is called a video', async (_name, reason, make) => {
    const res = await sendFile(await make(), 'video');

    expect([res.status, res.body]).toEqual([422, { code: 'video_rejected', message: 'Video rejected', reason }]);
    await expectNothingSaved();
  });

  it('a video that is called a photo', async () => {
    const res = await sendFile(clip);

    expect([res.status, res.body.code, res.body.reason]).toEqual([422, 'photo_rejected', 'type']);
    await expectNothingSaved();
  });

  it.each(['sound', ''])('a file of the kind "%s"', async (kind) => {
    const res = await sendFile(jpeg, kind);

    expect([res.status, res.body.code]).toEqual([400, 'bad_request']);
    await expectNothingSaved();
  });
});

describe('[010-AC40] a photo that is too large is refused, the rest works as usual', () => {
  it('10 MB are accepted, one byte more is not', async () => {
    // whatever stands after the end of a JPEG is not read
    const ofWeight = (weight: number) => Buffer.concat([jpeg, Buffer.alloc(weight - jpeg.length)]);

    const heavy = await sendFile(ofWeight(10 * megabyte + 1));

    expect([heavy.status, heavy.body.reason]).toEqual([422, 'weight']);
    await expectNothingSaved();
    expect((await sendFile(ofWeight(10 * megabyte))).status).toBe(201);
  });

  it('50 megapixels are accepted, one row more is not, and another request is answered meanwhile', async () => {
    const [allowed, larger] = await Promise.all([picture(10_000, 5_000).png().toBuffer(), picture(10_000, 5_001).png().toBuffer()]);

    const [large, account] = await Promise.all([sendFile(larger), getAccount(app, cookie)]);

    expect([large.status, large.body.reason, account.status]).toEqual([422, 'pixels', 200]);
    await expectNothingSaved();
    expect((await sendFile(allowed)).status).toBe(201);
  });
});

describe('[010-AC40] a video that is too large is refused, the rest works as usual', () => {
  it('10 MB are accepted, one byte more is not', async () => {
    const heavy = await sendFile(ofWeight(clip, 10 * megabyte + 1), 'video');

    expect([heavy.status, heavy.body.code, heavy.body.reason]).toEqual([422, 'video_rejected', 'weight']);
    await expectNothingSaved();
    expect((await sendFile(ofWeight(clip, 10 * megabyte), 'video')).status).toBe(201);
  });

  it('more than 720 × 1280 px', async () => {
    const res = await sendFile(tooWide, 'video');

    expect([res.status, res.body.reason]).toEqual([422, 'size']);
    await expectNothingSaved();
  });

  it('a second too long, and another request is answered meanwhile', async () => {
    const long = await makeVideo(largest, { pictures: Array.from({ length: 61 }, () => 1) });

    const [res, account] = await Promise.all([sendFile(long, 'video'), getAccount(app, cookie)]);

    expect([res.status, res.body.reason, account.status]).toEqual([422, 'length', 200]);
    await expectNothingSaved();
  });

  it('a heavy file gets more time to reach the storage', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');

    await sendFile(jpeg);
    await sendFile(clip, 'video');

    expect(timeout.mock.calls.flat().filter((wait) => wait >= 8_000)).toEqual([8_000, 30_000]);
    timeout.mockRestore();
  });
});

it('[010-AC42] a video is saved put together anew, without its title', async () => {
  const sent = await makeVideo(clip, { tags: { title: 'SecretTitle' } });
  expect(sent.includes('SecretTitle')).toBe(true);

  const res = await sendFile(sent, 'video');

  expect(res.status).toBe(201);
  const [saved] = await savedFiles();
  expect(saved).toMatchObject({ kind: 'video', ready: true, storyId: null });
  const { body, type, cacheControl } = storage.files.get(saved!.fileKey)!;
  expect([type, cacheControl, body.includes('SecretTitle')]).toEqual(['video/mp4', 'private, max-age=900', false]);
  expect((await openVideo(body)).pictures.packets).toHaveLength(10);
});

describe('[010-AC41] an accepted photo is created anew', () => {
  it.each([
    ['a tall one', 1500, 4000, '720x1920'],
    ['a wide one', 4000, 1500, '1080x405'],
    ['a small one is not enlarged', 300, 200, '300x200'],
  ])('whole: %s', async (_name, width, height, size) => {
    const { body, type, cacheControl } = await recreated(await picture(width, height).png().toBuffer());

    const saved = await sharp(body).metadata();
    expect([saved.format, `${saved.width}x${saved.height}`]).toEqual(['jpeg', size]);
    expect([type, cacheControl]).toEqual(['image/jpeg', 'private, max-age=900']);
  });

  it('without the place and the camera', async () => {
    const file = await picture(120, 120)
      .withExif({ IFD0: { Make: 'SecretCamera' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '41/1 18/1 0/1' } })
      .jpeg()
      .toBuffer();
    expect(file.includes('SecretCamera')).toBe(true);

    const { body } = await recreated(file);

    const { exif, xmp, iptc } = await sharp(body).metadata();
    expect([exif, xmp, iptc, body.includes('SecretCamera')]).toEqual([undefined, undefined, undefined, false]);
  });

  it('upright, when the phone only wrote down how it was held', async () => {
    const { body } = await recreated(await picture(200, 100).withMetadata({ orientation: 6 }).jpeg().toBuffer());

    const { width, height, orientation } = await sharp(body).metadata();
    expect([width, height, orientation]).toEqual([100, 200, undefined]);
  });

  it('from the first frame of an animation', async () => {
    const frames = await Promise.all(['red', 'blue'].map((colour) => picture(8, 8, colour).png().toBuffer()));

    const { body } = await recreated(await sharp(frames, { join: { animated: true } }).webp({ lossless: true }).toBuffer());

    expect((await sharp(body).metadata()).height).toBe(8);
    const [red, , blue] = (await sharp(body).stats()).channels.map(({ mean }) => mean);
    expect([red! > 240, blue! < 15]).toEqual([true, true]);
  });
});

describe('[010-AC46] no more than 60 files an hour', () => {
  const rows = (count: number, changes: object = {}) =>
    Array.from({ length: count }, () => ({ ownerId, kind: 'photo' as const, fileKey: randomUUID(), ready: true, ...changes }));

  it('the 61st is refused, whether the others got into a Story or not', async () => {
    await savedStory(ownerId);
    await prisma.storyFile.createMany({ data: rows(58, { ready: false }) });
    expect((await sendFile(jpeg)).status).toBe(201);
    storage.files.clear();

    const res = await sendFile(jpeg);

    expect([res.status, res.body.code]).toEqual([429, 'too_many_requests']);
    expect([storage.files.size, (await savedFiles()).length]).toEqual([0, 60]);
  });

  it('files sent more than an hour ago do not count', async () => {
    await prisma.storyFile.createMany({ data: rows(60, { createdAt: hoursAgo(1.1) }) });

    expect((await sendFile(jpeg)).status).toBe(201);
  });

  it('of 5 files sent at once after 58 only 2 are accepted', async () => {
    await prisma.storyFile.createMany({ data: rows(58) });

    const answers = await Promise.all(Array.from({ length: 5 }, () => sendFile(jpeg)));

    expect(answers.map((res) => res.status).sort()).toEqual([201, 201, 429, 429, 429]);
  });
});

describe('[010-AC47] a file without a Story', () => {
  const put = (fileKey: string) => storage.files.set(fileKey, { body: jpeg, type: 'image/jpeg', cacheControl: '' });

  async function oldFile(changes: Parameters<typeof waitingFile>[1] = {}) {
    const file = await waitingFile(ownerId, { createdAt: hoursAgo(6.1), ...changes });
    put(file.fileKey);
    return file;
  }

  // what is left of a file: the row, the file itself
  const leftOf = async ({ id, fileKey }: { id: string; fileKey: string }) => [
    await prisma.storyFile.count({ where: { id } }),
    storage.files.has(fileKey),
  ];

  it('nobody gets a link to it', async () => {
    const res = await sendFile(jpeg);

    const [file] = await savedFiles();
    expect([res.status, res.body]).toEqual([201, { id: file!.id }]);
    expect(file).toMatchObject({ kind: 'photo', ready: true, storyId: null });
  });

  it('is known to the database even when the storage did not take it', async () => {
    storage.refuses = true;

    const res = await sendFile(jpeg);

    expect([res.status, res.body.code]).toEqual([503, 'service_unavailable']);
    expect(await savedFiles()).toEqual([expect.objectContaining({ ready: false, storyId: null })]);
  });

  it('is deleted after 6 hours, a broken one too, but not while its window can still be open', async () => {
    const [old, broken] = [await oldFile(), await oldFile({ ready: false })];
    const fresh = await oldFile({ createdAt: hoursAgo(5.9) });

    await deleteUnusedStoryFiles();

    expect([await leftOf(old), await leftOf(broken), await leftOf(fresh)]).toEqual([[0, false], [0, false], [1, true]]);
  });

  it('a video and its cover are deleted too, whether they waited or were let go by a Story', async () => {
    const files = [await oldFile({ kind: 'video' }), await oldFile(), await oldFile({ ready: false, isCover: true })];

    await deleteUnusedStoryFiles();

    expect(await Promise.all(files.map(leftOf))).toEqual([[0, false], [0, false], [0, false]]);
  });

  it('a video in a Story keeps its cover', async () => {
    const { id: storyId } = await savedStory(ownerId, { createdAt: hoursAgo(48) });
    const cover = await oldFile({ storyId, isCover: true });

    await deleteUnusedStoryFiles();

    expect(await leftOf(cover)).toEqual([1, true]);
  });

  it('waits for the next time when the storage is down', async () => {
    const file = await oldFile();
    storage.refuses = true;
    await expect(deleteUnusedStoryFiles()).rejects.toThrow();
    expect(await leftOf(file)).toEqual([1, true]);

    storage.refuses = false;
    await deleteUnusedStoryFiles();

    expect(await leftOf(file)).toEqual([0, false]);
  });

  it('files of a Story stay, however old it is', async () => {
    const { file } = await savedStory(ownerId, { createdAt: hoursAgo(48) });
    await prisma.storyFile.update({ where: { id: file.id }, data: { createdAt: hoursAgo(48) } });
    put(file.fileKey);

    await deleteUnusedStoryFiles();

    expect(await leftOf(file)).toEqual([1, true]);
  });

  it('[010-AC48] a Story sent during the cleaning either has its file or learns that it is gone', async () => {
    // the Story is sent a little later each time, so that they meet at different steps
    for (let delay = 0; delay < 20; delay++) {
      const file = await oldFile();
      const [res] = await Promise.all([
        createStory(file.id),
        setTimeout(delay).then(deleteUnusedStoryFiles),
      ]);

      expect([[201, 1, true], [409, 0, false]]).toContainEqual([res.status, ...(await leftOf(file))]);
      await deleteStories();
    }
  });

  it('stays when a Story is taking it at the moment of the cleaning', async () => {
    const [file, { id: storyId }] = [await oldFile(), await savedStory(ownerId)];
    let cleaning: Promise<void>;

    await prisma.$transaction(async (tx) => {
      await tx.storyFile.update({ where: { id: file.id }, data: { storyId, isCover: true } });
      cleaning = deleteUnusedStoryFiles();
      // the cleaning has reached the file and waits for the Story
      await setTimeout(200);
    });
    await cleaning!;

    expect(await leftOf(file)).toEqual([1, true]);
    expect(await prisma.storyFile.findUnique({ where: { id: file.id } })).toMatchObject({ storyId, ready: true });
  });

  it('is deleted when the server starts, too', async () => {
    const file = await oldFile();
    // any free port: the test only needs the start
    vi.stubEnv('PORT', String(20_000 + Math.floor(Math.random() * 20_000)));

    await import('../src/server.js');

    await vi.waitFor(async () => expect(await leftOf(file)).toEqual([0, false]), 5_000);
  });
});
