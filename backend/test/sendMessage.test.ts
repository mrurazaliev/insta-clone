import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');
const { chatOf, send, textsOf } = await import('./chats.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

const notFound = { code: 'not_found', message: 'Not found' };
let anna: Person;
let boris: Person;

beforeEach(async () => {
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
});

describe('a text is sent', () => {
  it('[009-AC5] saved as the last message of the chat, and has only the name of its author', async () => {
    await send(boris, anna.username, 'the first one');

    const requestId = randomUUID();
    const res = await send(anna, boris.username, ' two\r\nlines ', { requestId });

    expect([res.status, res.body]).toEqual([
      201,
      {
        id: expect.any(String),
        number: 2,
        version: 2,
        author: anna.username,
        kind: 'text',
        text: 'two\nlines',
        reactions: [],
        createdAt: expect.any(String),
        requestId,
      },
    ]);
    expect(await textsOf(anna, boris)).toEqual(['the first one', 'two\nlines']);
    expect((await chatOf(anna, boris))!.lastAt!.toISOString()).toBe(res.body.createdAt);
  });

  it('[009-AC6] 2200 characters fit, an emoji is one of them', async () => {
    const text = '👍'.repeat(2200);
    expect((await send(anna, boris.username, text)).status).toBe(201);
    expect(await textsOf(anna, boris)).toEqual([text]);
  });

  it.each([
    ['empty', ''],
    ['only spaces and lines', ' \n\t '],
    ['longer than 2200', 'a'.repeat(2201)],
    ['not a text', 5],
    ['missing', undefined],
  ])('[009-AC6] refused when it is %s', async (_name, text) => {
    // in the changes, because a missing text would become the usual one
    const res = await send(anna, boris.username, '', { text });

    expect([res.status, res.body.code]).toEqual([400, 'bad_request']);
    expect(await chatOf(anna, boris)).toBeNull();
  });

  it('[009-AC3] refused to a name that nobody has, to a strange one and to oneself', async () => {
    for (const name of ['nobody.at.all', '%00', 'a%20b', anna.username, anna.username.toUpperCase()]) {
      const res = await send(anna, name);
      expect([name, res.status, res.body]).toEqual([name, 404, notFound]);
    }
    expect(await prisma.message.count({ where: { authorId: anna.id } })).toBe(0);
    expect(await prisma.chatMember.count({ where: { accountId: anna.id } })).toBe(0);
  });

  it('[009-AC2] capital letters in the name do not matter', async () => {
    expect((await send(anna, boris.username.toUpperCase())).status).toBe(201);
    expect(await textsOf(anna, boris)).toEqual(['Hello']);
  });

  it('[009-AC44] the sender is the person who is logged in, whatever the request says', async () => {
    const vera = await newPerson(app);
    const res = await send(anna, boris.username, 'Hello', { author: vera.username, authorId: vera.id });

    expect(res.body.author).toBe(anna.username);
    expect((await chatOf(anna, boris))!.messages.map(({ authorId }) => authorId)).toEqual([anna.id]);
  });

  it('[009-AC43] refused without login', async () => {
    const res = await request(app).post(`/api/chats/with/${boris.username}/messages`).send({ requestId: randomUUID(), text: 'Hello' });
    expect([res.status, res.body.code]).toEqual([401, 'login_required']);
  });
});

describe('one chat and one message', () => {
  it('[009-AC7] two first messages at the same time get into one chat', async () => {
    for (let i = 0; i < 10; i++) {
      const [one, two] = await Promise.all([newPerson(app), newPerson(app)]);
      const sent = await Promise.all([send(one, two.username, 'from one'), send(two, one.username, 'from two')]);

      expect(sent.map(({ status }) => status)).toEqual([201, 201]);
      const chat = (await chatOf(one, two))!;
      expect(chat.messages.map(({ text }) => text).sort()).toEqual(['from one', 'from two']);
      expect(chat.messages.map(({ number }) => number)).toEqual([1, 2]);
      expect(chat.members.map(({ accountId }) => accountId).sort()).toEqual([one.id, two.id].sort());
    }
  });

  it('[009-AC18] the same request again gives the message that is already there', async () => {
    const requestId = randomUUID();
    const first = await send(anna, boris.username, 'Hello', { requestId });
    const again = await send(anna, boris.username, 'Hello', { requestId });

    expect([first.status, again.status]).toEqual([201, 200]);
    expect(again.body).toEqual(first.body);
    expect((await chatOf(anna, boris))!.version).toBe(1);
  });

  it('[009-AC18] five of them at once make one message', async () => {
    const requestId = randomUUID();
    const sent = await Promise.all(Array.from({ length: 5 }, () => send(anna, boris.username, 'Hello', { requestId })));

    expect(sent.map(({ status }) => status).sort()).toEqual([200, 200, 200, 200, 201]);
    expect(await textsOf(anna, boris)).toEqual(['Hello']);
  });

  it('[009-AC18] a request of another chat is refused', async () => {
    const vera = await newPerson(app);
    const requestId = randomUUID();
    await send(anna, boris.username, 'Hello', { requestId });

    expect((await send(anna, vera.username, 'Hello', { requestId })).status).toBe(400);
    expect(await chatOf(anna, vera)).toBeNull();
  });
});

describe('limits', () => {
  it('[009-AC22] 60 messages a minute from one account', async () => {
    const sent = [];
    for (let i = 0; i < 61; i++) sent.push((await send(anna, boris.username, `message ${i}`)).status);

    expect(sent.filter((status) => status === 201)).toHaveLength(60);
    expect(sent.at(-1)).toBe(429);
    expect(await textsOf(anna, boris)).toHaveLength(60);
    // the other person is not touched by it
    expect((await send(boris, anna.username)).status).toBe(201);
  });

  it('[009-AC22] 180 messages a minute from one address', async () => {
    const own = createApp();
    const people = await Promise.all(Array.from({ length: 4 }, () => newPerson(own)));
    const from = (person: Person) =>
      request(own)
        .post(`/api/chats/with/${boris.username}/messages`)
        .set('Cookie', person.cookie)
        .set('X-Forwarded-For', '203.0.113.9')
        // refused later for having no text, but counted
        .send({});

    const sent: number[] = [];
    for (const person of people) for (let i = 0; i < 46; i++) sent.push((await from(person)).status);
    expect(sent.filter((status) => status === 400)).toHaveLength(180);
    expect(sent.filter((status) => status === 429)).toHaveLength(4);
  });

  it('[009-AC22] 20 new chats an hour, those of others are not counted', async () => {
    const people = await Promise.all(Array.from({ length: 22 }, () => newPerson(app)));
    await send(people[21]!, anna.username);
    for (const { username } of people.slice(0, 20)) expect((await send(anna, username)).status).toBe(201);

    const refused = await send(anna, people[20]!.username);
    expect([refused.status, refused.body.code]).toEqual([429, 'too_many_requests']);
    expect(await chatOf(anna, people[20]!)).toBeNull();
    // a chat that exists goes on
    expect((await send(anna, people[21]!.username)).status).toBe(201);

    await prisma.chat.updateMany({ where: { startedById: anna.id }, data: { createdAt: new Date(Date.now() - 61 * 60_000) } });
    expect((await send(anna, people[20]!.username)).status).toBe(201);
  });
});
