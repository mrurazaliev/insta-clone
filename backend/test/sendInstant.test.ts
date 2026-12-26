import { randomUUID } from 'node:crypto';
import request from 'supertest';
import sharp from 'sharp';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

const storage = await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');
const { hoursAgo } = await import('./stories.js');
const { follow, savedInstant, waiting } = await import('./instants.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();
const picture = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: 'red' } });
const jpeg = await picture(100, 60).jpeg().toBuffer();

let anna: Person;
// follows anna and is a close friend
let boris: Person;
// she and anna follow each other
let vera: Person;
// anna follows him
let gleb: Person;

beforeEach(async () => {
  storage.refuses = false;
  [anna, boris, vera, gleb] = await Promise.all([newPerson(app), newPerson(app), newPerson(app), newPerson(app)]);
  await Promise.all([follow(boris, anna), follow(vera, anna), follow(anna, vera), follow(anna, gleb)]);
  await anna.put(`/api/close-friends/${boris.username}`);
});

const upload = (body: Buffer | string = jpeg, { cookie } = anna) =>
  request(app).post('/api/instant-photos').set({ Cookie: cookie, 'Content-Type': 'image/jpeg' }).send(body);
const uploaded = async (body?: Buffer) => (await upload(body)).body.id as string;
const send = (photo: string, to: string, requestId: string = randomUUID(), from = anna) => from.post('/api/instants', { requestId, photo, to });
const sent = () => prisma.instant.findMany({ where: { authorId: anna.id, sentAt: { not: null } }, include: { recipients: true } });

describe('[015-AC6] only the chosen group gets it', () => {
  it.each([['close', () => boris], ['mutual', () => vera]] as const)('%s', async (to, recipient) => {
    const res = await send(await uploaded(), to);

    expect([res.status, res.body]).toEqual([201, {}]);
    const [instant] = await sent();
    expect(instant!.recipients.map(({ accountId }) => accountId)).toEqual([recipient().id]);
    for (const person of [anna, boris, vera, gleb]) expect(await waiting(person)).toHaveLength(person === recipient() ? 1 : 0);
  });

  it('later changes of the group change nothing', async () => {
    await send(await uploaded(), 'close');
    await anna.delete(`/api/close-friends/${boris.username}`);
    await anna.put(`/api/close-friends/${vera.username}`);

    expect(await waiting(boris)).toHaveLength(1);
    expect(await waiting(vera)).toEqual([]);
  });

  it('another group is refused', async () => {
    expect((await send(await uploaded(), 'everybody')).status).toBe(400);
  });
});

it('[015-AC7] an empty group: nothing is sent, and the photo can still be used', async () => {
  await anna.delete(`/api/close-friends/${boris.username}`);
  const photo = await uploaded();

  const res = await send(photo, 'close');

  expect([res.status, res.body.code]).toEqual([409, 'no_recipients']);
  expect(await sent()).toEqual([]);
  expect((await send(photo, 'mutual')).status).toBe(201);
});

describe('[015-AC8] the photo and a repeat', () => {
  it('a repeat makes no second Instant', async () => {
    const [photo, requestId] = [await uploaded(), randomUUID()];

    const answers = await Promise.all([send(photo, 'close', requestId), send(photo, 'close', requestId)]);
    const again = await send(await uploaded(), 'close', requestId);

    expect(answers.map(({ status }) => status).sort()).toEqual([200, 201]);
    expect(again.status).toBe(200);
    expect(await sent()).toHaveLength(1);
  });

  it("a photo that is somebody else's, sent already or does not exist is refused", async () => {
    const used = await uploaded();
    await send(used, 'close');

    for (const photo of [used, (await upload(jpeg, vera)).body.id, randomUUID()]) {
      const res = await send(photo, 'close');
      expect([res.status, res.body.code]).toEqual([409, 'photos_missing']);
    }
    expect(await sent()).toHaveLength(1);
  });

  it('what is not a photo is refused with the reason', async () => {
    const res = await upload('not a photo');
    expect([res.status, res.body]).toMatchObject([422, { code: 'photo_rejected' }]);
  });

  it('it is kept whole, at most 1080 × 1920, without the place and the camera', async () => {
    const id = await uploaded(await picture(4000, 2000).withMetadata({ orientation: 6 }).jpeg().toBuffer());

    const { fileKey } = await prisma.instant.findUniqueOrThrow({ where: { id } });
    const saved = await sharp(storage.files.get(fileKey)!.body).metadata();
    expect(saved).toMatchObject({ width: 960, height: 1920, format: 'jpeg' });
    expect(saved.exif).toBeUndefined();
  });

  it('when the storage fails, the photo cannot be sent', async () => {
    storage.refuses = true;
    expect((await upload()).status).toBe(503);
    storage.refuses = false;
    const { id } = await prisma.instant.findFirstOrThrow({ where: { authorId: anna.id } });
    expect((await send(id, 'close')).body.code).toBe('photos_missing');
  });
});

describe('[015-AC15] too many in an hour', () => {
  it('the 21st is refused and saves nothing, older ones do not count', async () => {
    for (let i = 0; i < 19; i++) await savedInstant(anna, [boris]);
    await savedInstant(anna, [boris], hoursAgo(2));
    const [last, extra] = [await uploaded(), await uploaded()];
    expect((await send(last, 'close')).status).toBe(201);

    const res = await send(extra, 'close');

    expect([res.status, res.body.code]).toEqual([429, 'too_many_requests']);
    expect(await sent()).toHaveLength(21);
  });

  it('the 61st photo is refused', async () => {
    await prisma.instant.createMany({ data: Array.from({ length: 60 }, () => ({ authorId: anna.id, fileKey: randomUUID() })) });
    expect((await upload()).status).toBe(429);
  });
});

it('[015-AC14] a guest sends nothing', async () => {
  for (const path of ['/api/instant-photos', '/api/instants']) {
    const res = await request(app).post(path).send({});
    expect([res.status, res.body.code]).toEqual([401, 'login_required']);
  }
});
