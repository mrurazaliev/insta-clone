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
const { changes, listChats, news, readChat, send } = await import('./chats.js');
const { hoursAgo } = await import('./stories.js');
const { deleteUnusedChatPhotos } = await import('../src/services/chatPhoto.service.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();
const jpeg = await sharp({ create: { width: 100, height: 60, channels: 3, background: 'red' } }).jpeg().toBuffer();

let anna: Person;
let boris: Person;

beforeEach(async () => {
  storage.files.clear();
  storage.refuses = false;
  await prisma.chatPhoto.deleteMany({ where: { messageId: null } });
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
});

const remove = (person: Person, id: string) => person.delete(`/api/messages/${id}`);
const lastIn = async (person: Person) => (await listChats(person)).body.chats[0]?.last.text;

async function sentPhoto() {
  const { body } = await request(app).post('/api/chat-photos').set({ Cookie: anna.cookie, 'Content-Type': 'image/jpeg' }).send(jpeg);
  const { id } = (await anna.post(`/api/chats/with/${boris.username}/messages`, { requestId: randomUUID(), photo: body.id })).body;
  const { fileKey } = await prisma.chatPhoto.findUniqueOrThrow({ where: { messageId: id } });
  return { id, photo: body.id as string, fileKey };
}

describe('deleting a message', () => {
  it('[009-AC34] it goes from both with its reactions, the lists show the earlier one', async () => {
    await send(anna, boris.username, 'first');
    const { id } = (await send(anna, boris.username, 'second')).body;
    await boris.put(`/api/messages/${id}/reaction`, { emoji: '👍' });
    const { version } = (await readChat(boris, anna.username)).body;
    const { mark } = await news(boris);

    expect((await remove(anna, id)).status).toBe(204);

    expect((await changes(boris, anna.username, version)).body).toMatchObject({ messages: [], gone: [id] });
    expect((await news(boris)).mark).toBeGreaterThan(mark);
    for (const [person, other] of [[anna, boris], [boris, anna]] as const) {
      expect((await readChat(person, other.username)).body.messages).toHaveLength(1);
      expect(await lastIn(person)).toBe('first');
    }
    expect(await prisma.reaction.count({ where: { messageId: id } })).toBe(0);
  });

  it('[009-AC34] without any message left the chat is in no list', async () => {
    const { id } = (await send(anna, boris.username)).body;
    await remove(anna, id);
    expect([(await listChats(anna)).body.chats, (await listChats(boris)).body.chats]).toEqual([[], []]);
  });

  it('[009-AC35] [009-AC42] the other person may not, for a stranger it does not exist', async () => {
    const { id } = (await send(anna, boris.username)).body;

    const refused = await remove(boris, id);
    expect([refused.status, refused.body.code]).toEqual([403, 'forbidden']);
    for (const other of [id, randomUUID(), 'x']) expect((await remove(await newPerson(app), other)).status).toBe(404);
    expect((await readChat(boris, anna.username)).body.messages).toHaveLength(1);
  });

  it('[009-AC36] the text and the file are gone, the photo cannot join another message', async () => {
    const text = (await send(anna, boris.username, 'a secret')).body.id;
    const { id, photo, fileKey } = await sentPhoto();
    expect(storage.files.has(fileKey)).toBe(true);

    await remove(anna, text);
    await remove(anna, id);

    const rows = await prisma.message.findMany({ where: { id: { in: [text, id] } } });
    expect(rows.map((row) => [row.text, row.deletedAt !== null])).toEqual([[null, true], [null, true]]);
    expect(storage.files.has(fileKey)).toBe(false);
    expect((await anna.get(`/api/messages/${id}`)).status).toBe(404);
    const again = await anna.post(`/api/chats/with/${boris.username}/messages`, { requestId: randomUUID(), photo });
    expect(again.body.code).toBe('files_missing');
  });

  it('[009-AC36] when the storage fails, the hourly cleaning takes the file', async () => {
    const { id, photo, fileKey } = await sentPhoto();
    storage.refuses = true;
    expect((await remove(anna, id)).status).toBe(204);
    expect(storage.files.has(fileKey)).toBe(true);

    storage.refuses = false;
    await prisma.chatPhoto.update({ where: { id: photo }, data: { createdAt: hoursAgo(7) } });
    await deleteUnusedChatPhotos();
    expect(storage.files.has(fileKey)).toBe(false);
  });

  it('[009-AC37] deleted twice, then a reaction to it', async () => {
    const { id } = (await send(anna, boris.username)).body;
    expect([(await remove(anna, id)).status, (await remove(anna, id)).status]).toEqual([204, 204]);
    expect((await boris.put(`/api/messages/${id}/reaction`, { emoji: '👍' })).status).toBe(404);
  });
});
