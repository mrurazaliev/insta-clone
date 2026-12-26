import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import request from 'supertest';
import sharp from 'sharp';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

const storage = await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');
const { changes, chatOf, emptyMessage, listChats, readChat, send } = await import('./chats.js');
const { hoursAgo } = await import('./stories.js');
const { deleteUnusedChatPhotos } = await import('../src/services/chatPhoto.service.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();
const megabyte = 1024 * 1024;
const picture = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: 'red' } });
const jpeg = await picture(100, 60).jpeg().toBuffer();

let anna: Person;
let boris: Person;

beforeEach(async () => {
  storage.files.clear();
  storage.refuses = false;
  await prisma.chatPhoto.deleteMany({ where: { messageId: null } });
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
});

const upload = (body: Buffer | string, { cookie } = anna) =>
  request(app).post('/api/chat-photos').set({ Cookie: cookie, 'Content-Type': 'image/jpeg' }).send(body);
const uploaded = async (body: Buffer = jpeg) => (await upload(body)).body.id as string;
const sendPhoto = (photo: unknown, requestId = randomUUID(), from = anna, to = boris) =>
  from.post(`/api/chats/with/${to.username}/messages`, { requestId, photo });
const savedPhotos = (person = anna) => prisma.chatPhoto.findMany({ where: { ownerId: person.id } });

// a photo that has waited for its message for 7 hours, with its file
async function oldPhoto(data: { ready?: boolean; createdAt?: Date } = {}) {
  const photo = await prisma.chatPhoto.create({
    data: { ownerId: anna.id, fileKey: randomUUID(), width: 1, height: 1, ready: true, createdAt: hoursAgo(7), ...data },
  });
  storage.files.set(photo.fileKey, { body: jpeg, type: 'image/jpeg', cacheControl: '' });
  return photo;
}
const leftOf = async ({ id, fileKey }: { id: string; fileKey: string }) => [
  await prisma.chatPhoto.count({ where: { id } }),
  storage.files.has(fileKey),
];

describe('a photo in a chat', () => {
  it('[009-AC23] joins one message, which both see with a link and the size', async () => {
    const res = await sendPhoto(await uploaded());

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ kind: 'photo', text: null, author: anna.username, photo: { width: 100, height: 60 } });
    const [photo] = await savedPhotos();
    expect(res.body.photo.link).toContain(photo!.fileKey);
    expect(res.body.photo.link).toContain('X-Amz-Expires=900');

    for (const answer of [await readChat(boris, anna.username), await changes(boris, anna.username, 0)]) {
      const [message] = answer.body.messages;
      expect(message).toMatchObject({ id: res.body.id, photo: { width: 100, height: 60 } });
      expect(Object.keys(message.photo).sort()).toEqual(['height', 'link', 'width']);
    }
    expect((await listChats(boris)).body.chats[0].last).toMatchObject({ kind: 'photo', text: null });
  });

  it('[009-AC23] a photo and a text are one message, sent again with another text it stays the first', async () => {
    const [photo, requestId] = [await uploaded(), randomUUID()];
    const sendWith = (text: string) => anna.post(`/api/chats/with/${boris.username}/messages`, { requestId, photo, text });

    expect((await sendWith('the sea')).body).toMatchObject({ kind: 'photo', text: 'the sea', photo: { width: 100 } });
    const again = await sendWith('changed');

    expect([again.status, again.body.text]).toEqual([200, 'the sea']);
    expect((await chatOf(anna, boris))!.messages).toHaveLength(1);
    expect((await listChats(boris)).body.chats[0].last).toMatchObject({ kind: 'photo', text: 'the sea' });
  });

  it('a text has no photo', async () => {
    expect((await send(anna, boris.username)).body).not.toHaveProperty('photo');
  });

  it('[009-AC23] is kept whole and upright, at most 1080 × 1920', async () => {
    const lying = await picture(4000, 2000).withMetadata({ orientation: 6 }).jpeg().toBuffer();

    const { body } = await sendPhoto(await uploaded(lying));

    expect(body.photo).toMatchObject({ width: 960, height: 1920 });
    const [photo] = await savedPhotos();
    expect(await sharp(storage.files.get(photo!.fileKey)!.body).metadata()).toMatchObject({ width: 960, height: 1920, format: 'jpeg' });
  });

  it('[009-AC26] the same sending makes one message and keeps its photo', async () => {
    const [photo, requestId] = [await uploaded(), randomUUID()];
    const answers = await Promise.all([sendPhoto(photo, requestId), sendPhoto(photo, requestId)]);
    // the site can save the same photo once more, when it did not hear that it was sent
    const again = await sendPhoto(await uploaded(), requestId);

    expect(answers.map(({ status }) => status).sort()).toEqual([200, 201]);
    expect([again.status, again.body.id]).toEqual([200, answers[0]!.body.id]);
    expect((await chatOf(anna, boris))!.messages).toHaveLength(1);
  });

  it('[009-AC42] joins only one message, and only of its owner', async () => {
    const photo = await uploaded();
    const stolen = await sendPhoto(photo, randomUUID(), boris, anna);
    expect([stolen.status, stolen.body.code]).toEqual([409, 'files_missing']);
    // nothing is left of the message that was refused
    expect(await chatOf(anna, boris)).toBeNull();

    expect((await sendPhoto(photo)).status).toBe(201);
    expect((await sendPhoto(photo)).status).toBe(409);
    expect((await chatOf(anna, boris))!.messages).toHaveLength(1);
  });

  it('[009-AC42] an unknown photo, one that is not saved, and a wrong body are refused', async () => {
    const { id } = await oldPhoto({ ready: false });
    for (const photo of [randomUUID(), id]) expect((await sendPhoto(photo)).body.code).toBe('files_missing');
    expect((await sendPhoto('nothing')).body.code).toBe('bad_request');
    const address = `/api/chats/with/${boris.username}/messages`;
    for (const wrong of [{ text: '' }, { text: 'a'.repeat(2201) }, { post: randomUUID() }]) {
      const refused = await anna.post(address, { requestId: randomUUID(), photo: await uploaded(), ...wrong });
      expect(refused.body.code).toBe('bad_request');
    }
    expect(await chatOf(anna, boris)).toBeNull();
  });
});

describe('[009-AC24] a file that does not suit is refused and not saved', () => {
  it.each([
    ['a GIF', 'type', () => picture(9, 9).gif().toBuffer()],
    ['a page', 'type', async () => '<!doctype html><script>alert(1)</script>'],
    ['nothing', 'type', async () => ''],
    ['a photo that was cut off', 'broken', async () => jpeg.subarray(0, jpeg.length / 2)],
    ['one byte more than 10 MB', 'weight', async () => Buffer.concat([jpeg, Buffer.alloc(10 * megabyte + 1 - jpeg.length)])],
    ['more than 50 megapixels', 'pixels', () => picture(10_000, 5_001).png().toBuffer()],
  ])('%s', async (_name, reason, make) => {
    const res = await upload(await make());

    expect([res.status, res.body.code, res.body.reason]).toEqual([422, 'photo_rejected', reason]);
    expect([storage.files.size, await savedPhotos()]).toEqual([0, []]);
  });

  it('PNG, WebP and exactly 10 MB are accepted', async () => {
    const files = [
      await picture(9, 9).png().toBuffer(),
      await picture(9, 9).webp().toBuffer(),
      Buffer.concat([jpeg, Buffer.alloc(10 * megabyte - jpeg.length)]),
    ];
    for (const file of files) expect((await upload(file)).status).toBe(201);
  });
});

it('[009-AC25] the saved file has neither the place nor the camera', async () => {
  const sent = await picture(120, 120)
    .withExif({ IFD0: { Make: 'SecretCamera' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '41/1 18/1 0/1' } })
    .jpeg()
    .toBuffer();
  expect(sent.includes('SecretCamera')).toBe(true);
  await upload(sent);

  expect(storage.files.size).toBe(1);
  const { body } = [...storage.files.values()][0]!;
  const { exif, xmp, iptc } = await sharp(body).metadata();
  expect([exif, xmp, iptc, body.includes('SecretCamera')]).toEqual([undefined, undefined, undefined, false]);
});

it('[009-AC22] 60 photos an hour, whether they were sent or not', async () => {
  const photo = { ownerId: anna.id, fileKey: 'x', width: 1, height: 1 };
  await prisma.chatPhoto.createMany({ data: Array.from({ length: 59 }, () => photo) });
  await prisma.chatPhoto.create({ data: { ...photo, createdAt: hoursAgo(1.1) } });

  expect((await upload(jpeg)).status).toBe(201);
  const refused = await upload(jpeg);
  expect([refused.status, refused.body.code]).toEqual([429, 'too_many_requests']);
  expect(storage.files.size).toBe(1);
  expect((await upload(jpeg, boris)).status).toBe(201);
});

describe('[009-AC27] one message with a fresh link', () => {
  it('is given to both, with the reader’s own `requestId` only', async () => {
    const { body } = await sendPhoto(await uploaded());

    const [own, others] = [await anna.get(`/api/messages/${body.id}`), await boris.get(`/api/messages/${body.id}`)];

    expect(own.body).toMatchObject({ id: body.id, requestId: body.requestId, photo: { width: 100 } });
    expect(others.body.photo.link).toContain('X-Amz-Expires=900');
    expect(others.body).not.toHaveProperty('requestId');
  });

  it('[009-AC42] is not given to a stranger, nor when it is deleted or unknown', async () => {
    const { body } = await sendPhoto(await uploaded());
    const stranger = await newPerson(app);
    expect((await stranger.get(`/api/messages/${body.id}`)).status).toBe(404);
    expect((await request(app).get(`/api/messages/${body.id}`)).status).toBe(401);
    for (const id of [randomUUID(), 'nothing']) expect((await anna.get(`/api/messages/${id}`)).status).toBe(404);

    await emptyMessage(body.id);
    expect((await anna.get(`/api/messages/${body.id}`)).status).toBe(404);
  });
});

describe('[009-AC28] a photo without a message', () => {
  it('nobody gets a link to it, and a guest cannot send one', async () => {
    const res = await upload(jpeg);
    expect(Object.keys(res.body)).toEqual(['id']);
    expect((await request(app).post('/api/chat-photos').send(jpeg)).status).toBe(401);
  });

  it('is known to the database even when the storage did not take it', async () => {
    storage.refuses = true;
    expect((await upload(jpeg)).status).toBe(503);
    expect(await savedPhotos()).toEqual([expect.objectContaining({ ready: false, messageId: null })]);
  });

  it('is deleted after 6 hours, a broken one too, but not a fresh one nor one in a message', async () => {
    const [old, broken, fresh] = [await oldPhoto(), await oldPhoto({ ready: false }), await oldPhoto({ createdAt: hoursAgo(5.9) })];
    await sendPhoto(await uploaded());
    const sent = (await savedPhotos()).find(({ messageId }) => messageId)!;
    await prisma.chatPhoto.update({ where: { id: sent.id }, data: { createdAt: hoursAgo(48) } });

    await deleteUnusedChatPhotos();

    expect(await Promise.all([old, broken, fresh, sent].map(leftOf))).toEqual([[0, false], [0, false], [1, true], [1, true]]);
  });

  it('waits for the next time when the storage is down', async () => {
    const photo = await oldPhoto();
    storage.refuses = true;
    await expect(deleteUnusedChatPhotos()).rejects.toThrow();
    expect(await leftOf(photo)).toEqual([1, true]);

    storage.refuses = false;
    await deleteUnusedChatPhotos();
    expect(await leftOf(photo)).toEqual([0, false]);
  });

  it('sent during the cleaning, it either has its file or is known to be gone', async () => {
    for (let delay = 0; delay < 10; delay++) {
      const photo = await oldPhoto();
      const [res] = await Promise.all([sendPhoto(photo.id), setTimeout(delay).then(deleteUnusedChatPhotos)]);
      expect([[201, 1, true], [409, 0, false]]).toContainEqual([res.status, ...(await leftOf(photo))]);
    }
  });

  it('is deleted when the server starts, too', async () => {
    const photo = await oldPhoto();
    // any free port: the test only needs the start
    vi.stubEnv('PORT', String(20_000 + Math.floor(Math.random() * 20_000)));
    await import('../src/server.js');
    await vi.waitFor(async () => expect(await leftOf(photo)).toEqual([0, false]), 5000);
  });
});
