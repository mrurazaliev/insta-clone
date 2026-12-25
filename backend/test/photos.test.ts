import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAccount, signUp } from './helpers.js';
import { accessKey, startStorage } from './storage.js';

const storage = await startStorage();
const { createApp } = await import('../src/app.js');
const { logger } = await import('../src/middlewares/logger.js');
const { prisma } = await import('../src/prisma.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();
const megabyte = 1024 * 1024;
const picture = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: 'red' } });
const jpeg = await picture(100, 100).jpeg().toBuffer();

let cookie: string;
let ownerId: string;

beforeEach(async () => {
  storage.files.clear();
  storage.refuses = false;
  const account = await signUp(app);
  cookie = account.cookie;
  ({ id: ownerId } = await prisma.account.findUniqueOrThrow({ where: { username: account.body.username } }));
});

afterEach(() => {
  vi.restoreAllMocks();
});

const sendPhoto = (body: Buffer | string, type = 'image/jpeg', shape = 'square') =>
  request(app).post(`/api/photos?shape=${shape}`).set({ Cookie: cookie, 'Content-Type': type }).send(body);

const savedPhotos = () => prisma.photo.findMany({ where: { ownerId } });

async function expectNothingSaved() {
  expect(storage.files.size).toBe(0);
  expect(await savedPhotos()).toEqual([]);
}

const row = (changes: object = {}) => ({ ownerId, shape: 'square' as const, fileKey: 'a', smallKey: 'b', ready: true, ...changes });

it('[005-AC66] a guest cannot send a photo', async () => {
  const res = await request(app).post('/api/photos?shape=square').set('Content-Type', 'image/jpeg').send(jpeg);

  expect([res.status, res.body.code]).toEqual([401, 'login_required']);
  expect(storage.files.size).toBe(0);
});

describe('[005-AC27] what is not a photo is refused and not saved', () => {
  it.each([
    ['a GIF', 'type', () => picture(9, 9).gif().toBuffer()],
    ['an SVG', 'type', async () => '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'],
    ['a page', 'type', async () => '<!doctype html><script>alert(1)</script>'],
    ['a text', 'type', async () => 'not a photo'],
    ['a photo that was cut off', 'broken', async () => jpeg.subarray(0, jpeg.length / 2)],
  ])('%s that is called a JPEG', async (_name, reason, make) => {
    const res = await sendPhoto(await make());

    expect([res.status, res.body]).toEqual([422, { code: 'photo_rejected', message: 'Photo rejected', reason }]);
    await expectNothingSaved();
  });

  it('nothing at all', async () => {
    const res = await request(app).post('/api/photos?shape=square').set('Cookie', cookie);

    expect([res.status, res.body.reason]).toEqual([422, 'type']);
  });

  it.each(['circle', ''])('a photo of the shape "%s"', async (shape) => {
    const res = await sendPhoto(jpeg, 'image/jpeg', shape);

    expect([res.status, res.body.code]).toEqual([400, 'bad_request']);
    await expectNothingSaved();
  });
});

describe('[005-AC28] a photo that is too large is refused, the rest works as usual', () => {
  // whatever stands after the end of a JPEG is not read
  const ofWeight = (weight: number) => Buffer.concat([jpeg, Buffer.alloc(weight - jpeg.length)]);

  it('10 MB are accepted, one byte more is not', async () => {
    const heavy = await sendPhoto(ofWeight(10 * megabyte + 1));

    expect([heavy.status, heavy.body.reason]).toEqual([422, 'weight']);
    await expectNothingSaved();
    expect((await sendPhoto(ofWeight(10 * megabyte))).status).toBe(201);
  });

  it('51 megapixels are refused, and another request is answered meanwhile', async () => {
    const [large, account] = await Promise.all([
      sendPhoto(await picture(10_000, 5_100).png().toBuffer()),
      getAccount(app, cookie),
    ]);

    expect([large.status, large.body.reason]).toEqual([422, 'pixels']);
    expect(account.status).toBe(200);
    await expectNothingSaved();
  });

  it('every other request still has at most 100 KB', async () => {
    const res = await request(app).patch('/api/account').set('Cookie', cookie).send({ theme: 'a'.repeat(100 * 1024) });

    expect(res.status).toBe(413);
  });

  it('no more than 8 photos are taken into work, the ninth is refused before it is read', async () => {
    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address() as AddressInfo;
    // says that a photo is coming, but does not send it
    const start = () => {
      const sending = httpRequest({
        port,
        host: '127.0.0.1',
        method: 'POST',
        path: '/api/photos?shape=square',
        headers: { Cookie: cookie, 'Content-Length': jpeg.length },
      });
      const status = new Promise((resolve) => sending.on('response', (res) => resolve(res.resume().statusCode)));
      sending.flushHeaders();
      return { sending, status };
    };

    const taken = Array.from({ length: 8 }, start);
    // time for all of them to be taken
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(await start().status).toBe(503);

    for (const { sending } of taken) sending.end(jpeg);
    expect(await Promise.all(taken.map(({ status }) => status))).toEqual(Array(8).fill(201));
    expect((await sendPhoto(jpeg)).status).toBe(201);
    server.closeAllConnections();
    server.close();
  });
});

describe('[005-AC29] a photo is saved as two new files', () => {
  it.each([
    ['square', '1080x1080', '480x480'],
    ['portrait', '1080x1350', '480x600'],
    ['landscape', '1080x565', '480x251'],
  ])('%s, without the place and the camera', async (shape, large, small) => {
    const sent = await picture(2000, 2000)
      .withExif({ IFD0: { Make: 'SecretCamera' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '41/1 18/1 0/1' } })
      .jpeg()
      .toBuffer();

    expect((await sendPhoto(sent, 'image/jpeg', shape)).status).toBe(201);

    const [photo] = await savedPhotos();
    expect([photo!.shape, photo!.ready, storage.files.size]).toEqual([shape, true, 2]);
    for (const [key, size] of [[photo!.fileKey, large], [photo!.smallKey, small]] as const) {
      const { body, type, cacheControl } = storage.files.get(key)!;
      const { width, height, exif } = await sharp(body).metadata();
      expect([`${width}x${height}`, exif, type, cacheControl]).toEqual([size, undefined, 'image/jpeg', 'private, max-age=900']);
    }
  });
});

describe('[005-AC24] a photo without a post', () => {
  it('nobody gets a link to it', async () => {
    const res = await sendPhoto(jpeg);

    const [photo] = await savedPhotos();
    expect([res.status, res.body]).toEqual([201, { id: photo!.id }]);
  });

  it('its files are known to the database even when the storage did not take them', async () => {
    const lines: unknown[] = [];
    vi.spyOn(logger, 'error').mockImplementation((...line: unknown[]) => void lines.push(line));
    storage.refuses = true;

    const res = await sendPhoto(jpeg);

    expect([res.status, res.body.code]).toEqual([503, 'service_unavailable']);
    expect(await savedPhotos()).toEqual([expect.objectContaining({ ready: false, postId: null })]);
    // the storage writes our key into its answer, it must not get into the log
    expect(JSON.stringify(lines)).toContain('InvalidAccessKeyId');
    expect(JSON.stringify(lines)).not.toContain(accessKey);
  });
});

describe('[005-AC34] no more than 600 photos an hour', () => {
  it('the 601st is refused, whether the others got into a post or not', async () => {
    const post = await prisma.post.create({ data: { authorId: ownerId, requestId: 'any', shape: 'square', caption: '' } });
    await prisma.photo.createMany({
      data: Array.from({ length: 599 }, (_, i) => row(i < 30 ? { postId: post.id, position: i } : { ready: i % 2 === 0 })),
    });
    expect((await sendPhoto(jpeg)).status).toBe(201);
    storage.files.clear();

    const res = await sendPhoto(jpeg);

    expect([res.status, res.body.code]).toEqual([429, 'too_many_requests']);
    expect(storage.files.size).toBe(0);
    expect(await prisma.photo.count({ where: { ownerId } })).toBe(600);
  });

  it('photos sent more than an hour ago do not count', async () => {
    const createdAt = new Date(Date.now() - 61 * 60_000);
    await prisma.photo.createMany({ data: Array.from({ length: 600 }, () => row({ createdAt })) });

    expect((await sendPhoto(jpeg)).status).toBe(201);
  });
});

it('[005-AC35] of 5 photos sent at once after 598 only 2 are accepted', async () => {
  await prisma.photo.createMany({ data: Array.from({ length: 598 }, () => row()) });

  const answers = await Promise.all(Array.from({ length: 5 }, () => sendPhoto(jpeg)));

  expect(answers.map((res) => res.status).sort()).toEqual([201, 201, 429, 429, 429]);
});
