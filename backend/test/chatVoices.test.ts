import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  BufferSource,
  BufferTarget,
  EncodedAudioPacketSource,
  EncodedPacket,
  EncodedPacketSink,
  Input,
  MP4,
  Output,
  WEBM,
  WebMOutputFormat,
} from 'mediabunny';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

const storage = await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');
const { chatOf, listChats, readChat } = await import('./chats.js');
const { hoursAgo } = await import('./stories.js');
const { deleteUnusedChatVoices } = await import('../src/services/chatVoice.service.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();
const file = (name: string) => readFileSync(new URL(name, import.meta.url));
// two and a half seconds each, as Chromium records them; Safari gives the second kind
const webm = file('voices/voice.webm');
const mp4 = file('voices/voice.mp4');
const bars = Array.from({ length: 40 }, (_, i) => i);

let anna: Person;
let boris: Person;

beforeEach(async () => {
  storage.files.clear();
  storage.refuses = false;
  await prisma.chatVoice.deleteMany({ where: { messageId: null } });
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
});

const upload = (body: Buffer, { cookie } = anna) =>
  request(app).post('/api/chat-voices').set({ Cookie: cookie, 'Content-Type': 'audio/webm' }).send(body);
const uploaded = async (body = webm) => (await upload(body)).body.id as string;
const sendVoice = (content: object, from = anna, to = boris) =>
  from.post(`/api/chats/with/${to.username}/messages`, { requestId: randomUUID(), bars, ...content });
const savedVoice = () => prisma.chatVoice.findFirstOrThrow({ where: { ownerId: anna.id } });

// the first sound of the recording again and again, until it lasts `seconds`
async function lasting(seconds: number, tags = {}) {
  const track = (await new Input({ formats: [WEBM], source: new BufferSource(webm) }).getPrimaryAudioTrack())!;
  const decoderConfig = (await track.getDecoderConfig())!;
  const { data, type, duration } = (await new EncodedPacketSink(track).getFirstPacket())!;
  const target = new BufferTarget();
  const output = new Output({ format: new WebMOutputFormat(), target });
  const sound = new EncodedAudioPacketSource('opus');
  output.addAudioTrack(sound, { name: 'secret name' });
  output.setMetadataTags(tags);
  await output.start();
  for (let i = 0; i < Math.round(seconds / duration); i++) await sound.add(new EncodedPacket(data, type, i * duration, duration), { decoderConfig });
  await output.finalize();
  return Buffer.from(target.buffer!);
}

describe('the file of a voice message', () => {
  it.each([
    ['WebM', webm, 'audio/webm', WEBM],
    ['MP4', mp4, 'audio/mp4', MP4],
  ])('[027-AC16] [027-AC18] %s is rebuilt and has the same sound', async (_, body, type, format) => {
    expect((await upload(body)).status).toBe(201);

    const { fileKey, seconds } = await savedVoice();
    expect(seconds).toBe(2);
    const saved = storage.files.get(fileKey)!;
    expect(saved.type).toBe(type);
    const track = (await new Input({ formats: [format], source: new BufferSource(saved.body) }).getPrimaryAudioTrack())!;
    expect(await track.computeDuration()).toBeGreaterThan(2);
  });

  it('[027-AC16] a title and a name of the track are not kept', async () => {
    const body = await lasting(2, { title: 'secret title' });
    expect(body.includes('secret title') && body.includes('secret name')).toBe(true);

    await uploaded(body);

    const saved = storage.files.get((await savedVoice()).fileKey)!.body;
    expect(saved.includes('secret')).toBe(false);
  });

  it('[027-AC9] from a second to 5 minutes, with 2 seconds more', async () => {
    const statuses = [];
    for (const seconds of [0.6, 1.2, 301, 303]) statuses.push((await upload(await lasting(seconds))).status);
    expect(statuses).toEqual([422, 201, 201, 422]);
  });

  it('[027-AC9] everything else is refused and not saved', async () => {
    const wrong = {
      empty: Buffer.alloc(0),
      text: Buffer.from('just a text'),
      video: file('videos/clip.mp4'),
      'WebM video': file('videos/clip.webm'),
      damaged: webm.subarray(0, 100),
      'too heavy': Buffer.concat([webm, Buffer.alloc(10 * 1024 * 1024 - webm.length + 1)]),
    };
    for (const [name, body] of Object.entries(wrong)) {
      const refused = await upload(body);
      expect([refused.status, refused.body.code], name).toEqual([422, 'voice_rejected']);
    }
    expect([await prisma.chatVoice.count({ where: { ownerId: anna.id } }), storage.files.size]).toEqual([0, 0]);
  });

  it('[027-AC17] 60 an hour, photos do not count', async () => {
    const some = (count: number, data: object) =>
      prisma.chatVoice.createMany({ data: Array.from({ length: count }, () => ({ ownerId: anna.id, fileKey: randomUUID(), seconds: 1, ...data })) });
    await some(59, {});
    await some(5, { createdAt: hoursAgo(2) });
    await prisma.chatPhoto.create({ data: { ownerId: anna.id, fileKey: randomUUID(), width: 1, height: 1 } });

    expect((await upload(webm)).status).toBe(201);
    const refused = await upload(webm);
    expect([refused.status, refused.body.code]).toEqual([429, 'too_many_requests']);
  });

  it('one that was never sent is deleted within a day', async () => {
    const old = await uploaded();
    await prisma.chatVoice.update({ where: { id: old }, data: { createdAt: hoursAgo(7) } });
    const fresh = await uploaded();

    await deleteUnusedChatVoices();

    expect((await prisma.chatVoice.findMany({ where: { ownerId: anna.id } })).map(({ id }) => id)).toEqual([fresh]);
    expect(storage.files.size).toBe(1);
  });
});

describe('a voice message', () => {
  it('[027-AC7] comes to both with a link, the length and the bars', async () => {
    const res = await sendVoice({ voice: await uploaded() });

    expect(res.status).toBe(201);
    const { fileKey } = await savedVoice();
    for (const message of [res.body, (await readChat(boris, anna.username)).body.messages[0]]) {
      expect(message).toMatchObject({ kind: 'voice', text: null, voice: { seconds: 2, bars } });
      expect(message.voice.link).toContain(fileKey);
      expect(Object.keys(message.voice).sort()).toEqual(['bars', 'link', 'seconds']);
    }
    expect((await listChats(boris)).body.chats[0].last).toMatchObject({ kind: 'voice', text: null });
  });

  it('[027-AC8] the same sending makes one message', async () => {
    const content = { voice: await uploaded(), requestId: randomUUID() };
    const statuses = (await Promise.all([sendVoice(content), sendVoice(content)])).map(({ status }) => status);
    expect(statuses.sort()).toEqual([200, 201]);
    expect((await chatOf(anna, boris))!.messages).toHaveLength(1);
  });

  it('[027-AC9] has nothing beside it, and 40 right bars', async () => {
    const voice = await uploaded();
    const wrong = [{ text: 'and a text' }, { photo: randomUUID() }, { bars: undefined }, { bars: [1] }, { bars: [...bars.slice(1), 101] }];
    for (const more of wrong) expect((await sendVoice({ voice, ...more })).status, JSON.stringify(more)).toBe(400);
    expect(await chatOf(anna, boris)).toBeNull();
  });

  it('[027-AC9] of another person, or sent already, is refused', async () => {
    const voice = await uploaded();
    expect((await sendVoice({ voice }, boris, anna)).body.code).toBe('files_missing');
    expect((await sendVoice({ voice })).status).toBe(201);
    expect((await sendVoice({ voice })).body.code).toBe('files_missing');
  });

  it('[027-AC13] deleted, it is gone for both together with the file; a stranger gets nothing', async () => {
    const { id } = (await sendVoice({ voice: await uploaded() })).body;
    const stranger = await newPerson(app);
    expect((await stranger.get(`/api/messages/${id}`)).status).toBe(404);
    expect((await stranger.delete(`/api/messages/${id}`)).status).toBe(404);
    expect(storage.files.size).toBe(1);

    expect((await anna.delete(`/api/messages/${id}`)).status).toBe(204);

    expect((await readChat(boris, anna.username)).body.messages).toEqual([]);
    expect(storage.files.size).toBe(0);
  });
});
