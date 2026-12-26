import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../src/generated/prisma/client.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson, savedPost } = await import('./posts.js');
const { chatOf, emptyMessage, listChats, markRead, news, readChat, send } = await import('./chats.js');
const { follow, waitingFile } = await import('./stories.js');
const { makePrivate } = await import('./strangers.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

type Person = Awaited<ReturnType<typeof newPerson>>;
let owner: Person;
let stranger: Person;

beforeEach(async () => {
  [owner, stranger] = await Promise.all([newPerson(app), newPerson(app)]);
  await makePrivate(owner.id);
});

const decide = (person: Person, answer: 'accept' | 'decline', name = stranger.username) => person.post(`/api/chats/with/${name}/${answer}`);
const write = (text = 'Hello') => send(stranger, owner.username, text);
const namesIn = async (person: Person, query = '') => (await listChats(person, query)).body.chats.map(({ username }: { username: string }) => username);
const requests = (person: Person) => namesIn(person, '?requests=1');
const requestOf = async (person: Person, name: string) => (await readChat(person, name)).body.request;
const bell = async (person: Person) => (await person.get('/api/notifications')).body.notifications.map(({ kind, username }: { kind: string; username: string }) => [kind, username]);

describe('a request', () => {
  it('[031-AC5] [031-AC13] waits apart: not in the list, not in the number of chats, but among the notifications', async () => {
    await write();

    expect(await namesIn(owner)).toEqual([]);
    expect(await requests(owner)).toEqual([stranger.username]);
    expect(await news(owner)).toMatchObject({ unread: 0, requests: 1, notifications: 1 });
    expect(await bell(owner)).toEqual([['messageRequest', stranger.username]]);
    expect(await requestOf(owner, stranger.username)).toBe('waiting');
    // the sender sees an ordinary chat
    expect([await namesIn(stranger), await requests(stranger), await requestOf(stranger, owner.username)]).toEqual([[owner.username], [], null]);
    expect((await news(stranger)).requests).toBe(0);
  });

  it('[031-AC5] the newest is the first, in parts', async () => {
    const people = await Promise.all(Array.from({ length: 21 }, () => newPerson(app)));
    for (const person of people) await send(person, owner.username);
    const first = (await listChats(owner, '?requests=1')).body;
    const second = (await listChats(owner, `?requests=1&after=${encodeURIComponent(first.next)}`)).body;

    const names = [...first.chats, ...second.chats].map(({ username }: { username: string }) => username);
    expect(names).toEqual(people.map(({ username }) => username).reverse());
    expect([first.chats.length, second.next]).toEqual([20, null]);
  });

  it('[031-AC6] [031-AC10] the owner leaves no trace in it', async () => {
    const { id, number } = (await write()).body;
    const before = await readChat(stranger, owner.username);

    expect((await markRead(owner, stranger.username, number)).status).toBe(204);
    expect((await owner.put(`/api/messages/${id}/reaction`, { emoji: '👍' })).status).toBe(403);
    expect((await readChat(stranger, owner.username)).body).toEqual(before.body);
  });

  it('[031-AC13] goes away together with its message', async () => {
    await emptyMessage((await write()).body.id);
    expect([await requests(owner), await bell(owner), (await news(owner)).requests]).toEqual([[], [], 0]);
  });
});

describe('the answer', () => {
  it('[031-AC7] an accepted request is an ordinary chat', async () => {
    const { number } = (await write()).body;
    const { mark } = await news(owner);
    expect((await decide(owner, 'accept')).status).toBe(204);

    expect([await namesIn(owner), await requests(owner), await bell(owner)]).toEqual([[stranger.username], [], []]);
    expect(await requestOf(owner, stranger.username)).toBeNull();
    const now = await news(owner);
    expect(now).toMatchObject({ unread: 1, requests: 0 });
    expect(now.mark).toBeGreaterThan(mark);
    await markRead(owner, stranger.username, number);
    expect((await readChat(stranger, owner.username)).body.seenTo).toBe(number);
    expect([(await write()).status, (await write()).status]).toEqual([201, 201]);
  });

  it('[031-AC8] [031-AC10] a declined request goes away, and the sender cannot tell', async () => {
    await write();
    const seen = async () => [(await write()).body, (await readChat(stranger, owner.username)).body, (await listChats(stranger)).body, await news(stranger)];
    const [before, { mark }] = [await seen(), await news(owner)];
    expect((await decide(owner, 'decline')).status).toBe(204);

    expect(await seen()).toEqual(before);
    expect((await stranger.post('/api/calls', { username: owner.username, video: false, offer: 'v=0' })).body.code).toBe('reply_awaited');
    expect([await namesIn(owner), await requests(owner), await bell(owner)]).toEqual([[], [], []]);
    // the other tabs of the owner learn about it
    expect((await news(owner)).mark).toBeGreaterThan(mark);
    expect(await requestOf(owner, stranger.username)).toBe('declined');
  });

  it('[031-AC10] [031-AC11] only the owner answers, and once', async () => {
    const vera = await newPerson(app);
    await write();
    const answers = [await decide(stranger, 'accept', owner.username), await decide(vera, 'accept'), await decide(vera, 'decline', owner.username)];
    expect(answers.map(({ status }) => status)).toEqual([404, 404, 404]);
    expect(await requests(owner)).toEqual([stranger.username]);

    await decide(owner, 'decline');
    expect([(await decide(owner, 'accept')).status, (await decide(owner, 'decline')).status]).toEqual([404, 404]);
  });

  const ways = [
    ['the owner writes', () => send(owner, stranger.username)],
    ['the owner lets them follow', async () => {
      await stranger.put(`/api/profiles/${owner.username}/follow`);
      const { status } = await owner.put(`/api/follow-requests/${stranger.username}`);
      expect(status).toBeLessThan(300);
    }],
    ['the account is opened', () => owner.patch('/api/profiles', { name: '', bio: '', isPrivate: false })],
  ] as const;
  it.each(ways.flatMap(([how, letIn]) => [[how, 'waiting', letIn], [how, 'declined', letIn]] as const))('[031-AC9] when %s, a %s request is accepted for good', async (_, state, letIn) => {
    await write();
    if (state === 'declined') await decide(owner, 'decline');
    const { mark } = await news(owner);
    await letIn();

    expect(await requestOf(owner, stranger.username)).toBeNull();
    expect([await namesIn(owner), await requests(owner)]).toEqual([[stranger.username], []]);
    expect((await news(owner)).mark).toBeGreaterThan(mark);
    // and it stays so when they are strangers again
    await makePrivate(owner.id);
    await prisma.follow.deleteMany({ where: { followedId: owner.id } });
    expect([(await write()).status, (await write()).status]).toEqual([201, 201]);
  });
});

it('[031-AC2] a follower writes at once', async () => {
  await follow(stranger.id, [owner]);
  await write();
  expect([await namesIn(owner), await requests(owner)]).toEqual([[stranger.username], []]);
});

it('[031-AC3] a chat goes on when the account is closed later or the person follows no more', async () => {
  const [open, follower] = [await newPerson(app), stranger];
  await send(stranger, open.username);
  await makePrivate(open.id);
  await follow(follower.id, [owner]);
  await write();
  await prisma.follow.deleteMany({ where: { followedId: owner.id } });

  for (const to of [open, owner]) {
    expect((await send(stranger, to.username)).status).toBe(201);
    expect([await namesIn(to), await requests(to)]).toEqual([[stranger.username], []]);
  }
});

it('[031-AC1] two private accounts write to each other at once: nobody has to ask', async () => {
  await makePrivate(stranger.id);
  const answers = await Promise.all([write(), send(owner, stranger.username)]);
  expect(answers.map(({ status }) => status)).toEqual([201, 201]);
  expect(await chatOf(owner, stranger)).toMatchObject({ waitsForId: null, isDeclined: false });
});

describe('[031-AC4] a stranger mentions a private account in a Story', () => {
  const mention = async () => {
    const { id: file } = await waitingFile(stranger.id);
    const mentions = [{ username: owner.username, x: 50, y: 50 }];
    return stranger.post('/api/stories', { requestId: randomUUID(), file, color: '#102030', mentions });
  };
  const messages = async () => (await chatOf(owner, stranger))!.messages.length;

  it('the message comes as a request, and only one', async () => {
    expect((await mention()).status).toBe(201);
    expect(await requests(owner)).toEqual([stranger.username]);
    expect((await write()).body.code).toBe('reply_awaited');

    expect((await mention()).status).toBe(201);
    await decide(owner, 'decline');
    expect((await mention()).status).toBe(201);
    expect(await messages()).toBe(1);
  });

  it('in an ordinary chat it comes as before', async () => {
    await write();
    await decide(owner, 'accept');
    await mention();
    expect(await messages()).toBe(2);
  });
});

it('[031-AC1] a post is a request too, and the only message', async () => {
  const { id } = await savedPost(stranger.id);
  const first = await stranger.post(`/api/chats/with/${owner.username}/messages`, { requestId: randomUUID(), post: id });
  expect([first.status, (await write()).status]).toEqual([201, 403]);
  expect(await requests(owner)).toEqual([stranger.username]);
});

it('[031-AC3] the migration makes requests only of the chats that wait for a first answer', async () => {
  const sql = readFileSync('prisma/migrations/20261226260000_message_requests/migration.sql', 'utf8');
  const people = { answered: await newPerson(app), follower: await newPerson(app), open: await newPerson(app) };
  await prisma.account.update({ where: { id: owner.id }, data: { isPrivate: false } });
  for (const person of [stranger, people.answered, people.follower]) await send(person, owner.username);
  await send(owner, people.answered.username);
  await send(stranger, people.open.username);
  await makePrivate(owner.id);
  await follow(people.follower.id, [owner]);

  // eslint-disable-next-line no-restricted-syntax -- the text of our own migration, nobody types it
  await prisma.$executeRaw(Prisma.raw(sql.slice(sql.indexOf('UPDATE "Chat"'))));

  const waits = async (one: Person, two: Person) => (await chatOf(one, two))!.waitsForId;
  expect(await waits(owner, stranger)).toBe(owner.id);
  for (const person of [people.answered, people.follower]) expect(await waits(owner, person)).toBeNull();
  expect(await waits(people.open, stranger)).toBeNull();
});
