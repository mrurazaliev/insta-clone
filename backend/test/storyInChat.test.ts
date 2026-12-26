import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');
const { chatOf, listChats, news, readChat, send } = await import('./chats.js');
const { hoursAgo, savedStory, waitingFile, watch } = await import('./stories.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Person;
let boris: Person;
let vera: Person;

beforeEach(async () => {
  [anna, boris, vera] = await Promise.all([newPerson(app), newPerson(app), newPerson(app)]);
});

const about = (person: Person, to: Person, story: string, requestId = randomUUID(), text: unknown = 'nice') =>
  person.post(`/api/chats/with/${to.username}/messages`, { requestId, story, text });
const publish = async (author: Person, mentioned: Person[], requestId = randomUUID()) => {
  const { id: file } = await waitingFile(author.id);
  const mentions = mentioned.map(({ username }) => ({ username, x: 50, y: 50 }));
  return author.post('/api/stories', { requestId, file, color: '#102030', mentions });
};
const lastSeenBy = async (person: Person, other: Person) => (await readChat(person, other.username)).body.messages.at(-1);
const open = (person: Person, message: string) => person.get(`/api/messages/${message}/story`);
const age = (id: string) => prisma.story.update({ where: { id }, data: { createdAt: hoursAgo(25) } });

describe('a text about a Story', () => {
  it('[009-AC57] goes to its author with the Story, a repeated request makes no second one', async () => {
    const story = await savedStory(anna.id);
    await watch(story.id, boris.id);
    const requestId = randomUUID();

    const res = await about(boris, anna, story.id, requestId);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ kind: 'story', text: 'nice', author: boris.username });
    expect((await about(boris, anna, story.id, requestId)).status).toBe(200);
    expect((await chatOf(anna, boris))!.messages).toHaveLength(1);
    expect(await lastSeenBy(anna, boris)).toMatchObject({ kind: 'story', text: 'nice', story: { author: anna.username } });
    expect((await listChats(anna)).body.chats[0].last).toMatchObject({ kind: 'story', text: 'nice' });
  });

  it('[009-AC65] a Story that is gone is refused, and nothing is saved', async () => {
    const [deleted, old] = [await savedStory(anna.id), await savedStory(anna.id)];
    await prisma.story.update({ where: { id: deleted.id }, data: { deletedAt: new Date() } });
    await age(old.id);

    for (const id of [deleted.id, old.id, randomUUID()]) {
      const refused = await about(boris, anna, id);
      expect([refused.status, refused.body.code]).toEqual([409, 'attachment_gone']);
    }
    expect(await chatOf(anna, boris)).toBeNull();
  });

  it('[009-AC57] only to the author of the Story, and never without a text', async () => {
    const story = await savedStory(anna.id);
    expect((await about(boris, vera, story.id)).body.code).toBe('bad_request');
    for (const text of ['', ' ', undefined, 'a'.repeat(2201)]) {
      const refused = await boris.post(`/api/chats/with/${anna.username}/messages`, { requestId: randomUUID(), story: story.id, text });
      expect(refused.status).toBe(400);
    }
  });

  it('[009-AC67] who is not mentioned and has seen it cannot open it, its author can', async () => {
    const story = await savedStory(anna.id);
    const { id } = (await about(boris, anna, story.id)).body;
    expect((await open(boris, id)).status).toBe(200);

    await watch(story.id, boris.id);

    expect(await lastSeenBy(boris, anna)).toMatchObject({ text: 'nice', story: null });
    expect((await open(boris, id)).status).toBe(404);
    expect((await open(anna, id)).body).toMatchObject({ own: true, author: anna.username, story: { id: story.id } });
  });
});

describe('a mention in a Story', () => {
  it('[009-AC59] everybody mentioned gets one message, a repeated publishing adds none', async () => {
    const requestId = randomUUID();
    const before = (await news(boris)).unread;
    await publish(anna, [boris, vera], requestId);
    await publish(anna, [boris, vera], requestId);

    for (const person of [boris, vera]) {
      expect((await chatOf(anna, person))!.messages).toHaveLength(1);
      expect(await lastSeenBy(person, anna)).toMatchObject({ kind: 'mention', text: null, author: anna.username, story: { author: anna.username } });
    }
    expect((await news(boris)).unread).toBe(before + 1);
    expect((await listChats(boris)).body.chats[0].last).toMatchObject({ kind: 'mention', own: false });
  });

  it('[009-AC59] joins the chat that is there, and starts one outside the limit of new chats', async () => {
    await send(boris, anna.username, 'Hello');
    await publish(anna, [boris, vera]);
    expect((await chatOf(anna, boris))!.messages.map(({ kind }) => kind)).toEqual(['text', 'mention']);
    expect(await prisma.chat.count({ where: { startedById: anna.id } })).toBe(0);
  });

  it('[009-AC59] ten people fit in the time of one publishing', async () => {
    const people = await Promise.all(Array.from({ length: 10 }, () => newPerson(app)));
    const startedAt = Date.now();
    expect((await publish(anna, people)).status).toBe(201);
    expect(Date.now() - startedAt).toBeLessThan(4000);
    expect(await prisma.message.count({ where: { authorId: anna.id, kind: 'mention' } })).toBe(10);
  });

  it('[009-AC60] [009-AC61] [009-AC63] opens from the chat again and again, nowhere else, and counts one view', async () => {
    const { id } = (await publish(anna, [boris])).body;
    const other = await savedStory(anna.id);
    const message = (await lastSeenBy(boris, anna)).id;

    for (let i = 0; i < 3; i++) {
      const res = await open(boris, message);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ own: false, story: { id }, links: { file: expect.any(String), cover: null } });
      expect((await boris.put(`/api/stories/${id}/view`)).status).toBe(204);
    }

    expect((await boris.get(`/api/stories?author=${anna.username}`)).body.stories.map((story: { id: string }) => story.id)).toEqual([other.id]);
    expect((await boris.get(`/api/stories/${id}/links`)).status).toBe(404);
    expect((await anna.get(`/api/stories?author=${anna.username}`)).body.stories.find((story: { id: string }) => story.id === id).views).toBe(1);
  });

  it('[009-AC62] after 24 hours, deleted, or for a stranger there is no Story and no link', async () => {
    const { id } = (await publish(anna, [boris])).body;
    const message = (await lastSeenBy(boris, anna)).id;
    expect((await open(vera, message)).status).toBe(404);
    for (const other of [randomUUID(), 'x']) expect((await open(boris, other)).status).toBe(404);

    await age(id);
    expect([(await open(boris, message)).status, (await open(anna, message)).status]).toEqual([404, 404]);
    expect(await lastSeenBy(boris, anna)).toMatchObject({ kind: 'mention', story: null });

    await publish(anna, [boris]);
    const next = await lastSeenBy(boris, anna);
    const { storyId } = await prisma.message.findUniqueOrThrow({ where: { id: next.id } });
    expect((await anna.delete(`/api/stories/${storyId}`)).status).toBe(204);
    expect((await open(boris, next.id)).status).toBe(404);
    expect(await lastSeenBy(boris, anna)).toMatchObject({ kind: 'mention', story: null });
  });
});
