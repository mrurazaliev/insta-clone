import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { cleanNotes } = await import('../src/services/note.service.js');
const { newPerson } = await import('./posts.js');
const { chatOf, readChat, listChats } = await import('./chats.js');
const { hoursAgo } = await import('./stories.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
let anna: Person;
let boris: Person;

const follow = (from: Person, to: Person) => from.put(`/api/profiles/${to.username}/follow`);
const publish = (person: Person, note: object = {}) => person.put('/api/notes', { requestId: randomUUID(), text: 'At the sea', audience: 'mutual', ...note });
const seenBy = async (person: Person) => (await person.get('/api/notes')).body.notes.map(({ username }: { username: string }) => username);
const reply = (from: Person, to: Person, note: string, text = 'Take me with you') => from.post(`/api/chats/with/${to.username}/messages`, { requestId: randomUUID(), note, text });

beforeEach(async () => {
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
  await follow(anna, boris);
  await follow(boris, anna);
});

describe('publishing', () => {
  it('[037-AC7] the author has it at once, the next one takes its place, the same request changes nothing', async () => {
    const requestId = randomUUID();
    const first = await publish(anna, { requestId, text: ' 🌊 At the sea ' });
    expect(first.status).toBe(200);
    expect(first.body).toEqual({ id: expect.any(String), text: '🌊 At the sea', song: null, audience: 'mutual', username: anna.username, name: '', avatar: null, createdAt: expect.any(String) });
    expect((await publish(anna, { requestId, text: 'lost' })).body).toEqual(first.body);
    expect((await anna.get('/api/notes')).body).toEqual({ mine: first.body, notes: [] });

    await publish(anna, { text: 'At home' });
    expect((await anna.get('/api/notes')).body.mine.text).toBe('At home');
    expect(await prisma.note.count({ where: { accountId: anna.id } })).toBe(1);
    expect((await anna.delete('/api/notes')).status).toBe(204);
    expect((await anna.get('/api/notes')).body.mine).toBeNull();
  });

  it('[037-AC7] after 24 hours nobody sees it, and it is deleted', async () => {
    await publish(anna);
    await prisma.note.update({ where: { accountId: anna.id }, data: { createdAt: hoursAgo(24) } });
    expect([(await anna.get('/api/notes')).body.mine, await seenBy(boris), (await boris.get(`/api/notes/${anna.username}`)).status]).toEqual([null, [], 404]);
    await cleanNotes();
    expect(await prisma.note.count({ where: { accountId: anna.id } })).toBe(0);
  });

  it('[037-AC14] wrong ones are refused and change nothing', async () => {
    await publish(anna, { text: 'stays' });
    for (const wrong of [{ text: '' }, { text: '  ' }, { text: 'x'.repeat(61) }, { text: undefined }, { song: 'unknown' }, { audience: 'all' }, { requestId: 'one' }]) {
      expect([wrong, (await publish(anna, wrong)).status]).toEqual([wrong, 400]);
    }
    expect((await publish(anna, { text: '🌊'.repeat(60) })).status).toBe(200);
    await boris.delete('/api/notes');
    expect((await anna.get('/api/notes')).body.mine.text).toBe('🌊'.repeat(60));
  });

  it('[037-AC12] [037-AC13] a melody of the list alone or with a text; an answer keeps its title', async () => {
    const { songs } = (await anna.get('/api/songs')).body;
    expect(songs.length).toBeGreaterThan(9);
    for (const { seconds } of songs) expect(seconds).toBeLessThanOrEqual(30);
    const { body } = await publish(anna, { text: undefined, song: songs[0].id });
    expect(body).toMatchObject({ text: null, song: songs[0] });
    expect((await boris.get(`/api/notes/${anna.username}`)).body.song).toEqual(songs[0]);
    expect((await reply(boris, anna, body.id)).body.note).toBe(songs[0].title);
    expect((await publish(anna, { song: songs[1].id })).body).toMatchObject({ text: 'At the sea', song: songs[1] });
  });

  it('[037-AC14] 20 an hour', async () => {
    for (let i = 0; i < 20; i++) expect((await publish(anna)).status).toBe(200);
    expect((await publish(anna)).body.code).toBe('too_many_requests');
    expect((await publish(boris)).status).toBe(200);
  });
});

describe('[037-AC8] who sees it', () => {
  const sees = async (person: Person) => {
    const { status, body } = await person.get(`/api/notes/${anna.username}`);
    expect((await seenBy(person)).includes(anna.username)).toBe(status === 200);
    if (status !== 200) expect([status, body.code]).toEqual([404, 'not_found']);
    else expect(body.audience).toBeUndefined();
    return status === 200;
  };

  it('mutual follows, while they are mutual', async () => {
    const [follower, followed, stranger] = await Promise.all([newPerson(app), newPerson(app), newPerson(app)]);
    await follow(follower, anna);
    await follow(anna, followed);
    await publish(anna);
    for (const [person, expected] of [[boris, true], [follower, false], [followed, false], [stranger, false]] as const) expect(await sees(person)).toBe(expected);
    await boris.delete(`/api/profiles/${anna.username}/follow`);
    expect(await sees(boris)).toBe(false);
  });

  it('close friends, while they are on the list', async () => {
    const vera = await newPerson(app);
    await follow(vera, anna);
    await anna.put(`/api/close-friends/${vera.username}`);
    await publish(anna, { audience: 'close' });
    expect([await sees(vera), await sees(boris)]).toEqual([true, false]);
    await anna.delete(`/api/close-friends/${vera.username}`);
    expect(await sees(vera)).toBe(false);
  });

  it('the newest is the first', async () => {
    const vera = await newPerson(app);
    await follow(vera, boris);
    await follow(boris, vera);
    await publish(vera);
    await publish(anna);
    expect(await seenBy(boris)).toEqual([anna.username, vera.username]);
  });
});

describe('the answer', () => {
  it('[037-AC10] is a message with the words of the note, also when it is gone', async () => {
    const { id } = (await publish(anna, { text: 'At the sea' })).body;
    const { status, body } = await reply(boris, anna, id);
    expect(status).toBe(201);
    expect(body).toMatchObject({ kind: 'note', note: 'At the sea', text: 'Take me with you' });
    await anna.delete('/api/notes');
    expect((await readChat(anna, boris.username)).body.messages).toEqual([expect.objectContaining({ kind: 'note', note: 'At the sea' })]);
    expect((await listChats(anna)).body.chats[0].last).toMatchObject({ kind: 'note', text: 'Take me with you' });
    await boris.delete(`/api/messages/${body.id}`);
    expect((await chatOf(anna, boris))!.messages[0]).toMatchObject({ note: null, text: null });
  });

  it('[037-AC14] nobody answers a note that is gone, replaced, of somebody else or not for them', async () => {
    const vera = await newPerson(app);
    const old = (await publish(anna)).body.id;
    const { id } = (await publish(anna)).body;
    const answers = [await reply(boris, anna, old), await reply(vera, anna, id), await reply(boris, vera, id), await reply(boris, anna, randomUUID())];
    expect(answers.map(({ body }) => body.code)).toEqual(Array(4).fill('attachment_gone'));
    expect((await reply(boris, anna, id, '')).status).toBe(400);
    expect(await chatOf(anna, boris)).toBeNull();
  });
});
