import request from 'supertest';
import sharp from 'sharp';
import { beforeEach, expect, it, vi } from 'vitest';
import { signUp } from './helpers.js';
import { startStorage } from './storage.js';

const storage = await startStorage();
const { createApp } = await import('../src/app.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

const picture = () => sharp({ create: { width: 900, height: 600, channels: 3, background: 'red' } });
const jpeg = await picture().jpeg().toBuffer();

let cookie: string;
let username: string;

beforeEach(async () => {
  storage.files.clear();
  storage.refuses = false;
  const account = await signUp(app);
  cookie = account.cookie;
  username = account.body.username;
});

const send = (body: Buffer | string) => request(app).put('/api/avatar').set({ Cookie: cookie, 'Content-Type': 'image/jpeg' }).send(body);
const profile = async () => (await request(app).get(`/api/profiles/${username}`).set('Cookie', cookie)).body;
const savedKey = () => [...storage.files.keys()][0]!;

it('[004-AC16] an avatar is saved and seen in the profile, a new one takes its place', async () => {
  expect((await profile()).avatar).toBeNull();

  const first = await send(jpeg);
  const firstKey = savedKey();
  expect([first.status, first.body.username]).toEqual([200, username]);
  expect((await profile()).avatar).toContain(firstKey);

  await send(jpeg);
  expect(storage.files.size).toBe(1);
  expect(savedKey()).not.toBe(firstKey);
  expect((await profile()).avatar).toContain(savedKey());
});

it('[004-AC17] what is not a photo or is too heavy is refused, the old avatar stays', async () => {
  await send(jpeg);
  const key = savedKey();
  const heavy = Buffer.concat([jpeg, Buffer.alloc(10 * 1024 * 1024)]);

  for (const [body, reason] of [['not a photo', 'type'], [heavy, 'weight']] as const) {
    const res = await send(body);
    expect([res.status, res.body.reason]).toEqual([422, reason]);
  }
  expect([...storage.files.keys()]).toEqual([key]);
  expect((await profile()).avatar).toContain(key);
});

it('[004-AC17] when the storage fails, the old avatar stays', async () => {
  await send(jpeg);
  const key = savedKey();
  storage.refuses = true;

  expect((await send(jpeg)).status).toBe(503);
  expect((await profile()).avatar).toContain(key);
});

it('[004-AC18] the file is new: a square JPEG without the place and the camera', async () => {
  const sent = await picture()
    .withExif({ IFD0: { Make: 'SecretCamera' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '41/1 18/1 0/1' } })
    .jpeg()
    .toBuffer();

  await send(sent);

  const { format, width, height, exif } = await sharp(storage.files.get(savedKey())!.body).metadata();
  expect([format, width, height, exif]).toEqual(['jpeg', 480, 480, undefined]);
});

it('[004-AC13] a guest cannot send an avatar', async () => {
  expect((await request(app).put('/api/avatar').set('Content-Type', 'image/jpeg').send(jpeg)).status).toBe(401);
  expect(storage.files.size).toBe(0);
});