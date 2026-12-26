import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');
const { changes, chatOf, emptyMessage, markRead, readChat, send } = await import('./chats.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Person;
let boris: Person;

beforeEach(async () => {
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
});

type Message = { id: string; number: number; version: number; text: string };
const textsIn = (messages: Message[]) => messages.map(({ text }) => text);
const notFound = { code: 'not_found', message: 'Not found' };

describe('a chat is read', () => {
  it('[009-AC2] the last 30, new ones below, capital letters do not matter', async () => {
    for (let i = 1; i <= 32; i++) await send(anna, boris.username, `message ${i}`);

    const { status, body } = await readChat(boris, anna.username.toUpperCase());

    expect([status, body.username, body.version]).toEqual([200, anna.username, 32]);
    expect(textsIn(body.messages)).toEqual(Array.from({ length: 30 }, (_, i) => `message ${i + 3}`));
    expect(body.next).toBe(3);
  });

  it('[009-AC4] opening an empty one creates nothing', async () => {
    const { status, body } = await readChat(anna, boris.username);

    expect([status, body]).toEqual([200, { username: boris.username, name: '', avatar: null, version: 0, seenTo: 0, request: null, messages: [], next: null }]);
    expect((await changes(anna, boris.username, 0)).body).toEqual({ version: 0, seenTo: 0, request: null, messages: [], gone: [], more: false });
    expect(await chatOf(anna, boris)).toBeNull();
  });

  it('[025-AC7] the name and the avatar of the other person, also before the first message', async () => {
    await prisma.account.update({ where: { id: boris.id }, data: { name: 'Boris', avatarKey: 'avatars/boris.jpg' } });

    const { body } = await readChat(anna, boris.username);
    expect(body.name).toBe('Boris');
    expect(body.avatar).toContain('avatars/boris.jpg');
  });

  it('[009-AC11] in parts, nothing twice and nothing lost when new ones come meanwhile', async () => {
    for (let i = 1; i <= 70; i++) await send(i % 2 ? anna : boris, i % 2 ? boris.username : anna.username, `message ${i}`);

    const first = (await readChat(anna, boris.username)).body;
    await send(boris, anna.username, 'a new one');
    const second = (await readChat(anna, boris.username, `?before=${first.next}`)).body;
    await send(boris, anna.username, 'one more');
    const third = (await readChat(anna, boris.username, `?before=${second.next}`)).body;

    expect([first, second, third].map(({ messages }) => messages.length)).toEqual([30, 30, 10]);
    expect(textsIn([...third.messages, ...second.messages, ...first.messages])).toEqual(
      Array.from({ length: 70 }, (_, i) => `message ${i + 1}`),
    );
    expect(third.next).toBeNull();
  });

  it('[009-AC3] a name that nobody has and oneself are not found', async () => {
    for (const name of ['nobody.at.all', '%00', anna.username]) {
      const answers = [await readChat(anna, name), await changes(anna, name, 0), await markRead(anna, name, 1)];
      expect(answers.map(({ status, body }) => [status, body])).toEqual(Array(3).fill([404, notFound]));
    }
  });

  it('[009-AC45] exactly these fields, the request only in one\'s own', async () => {
    await send(anna, boris.username, 'from Anna');
    await send(boris, anna.username, 'from Boris');

    const { body } = await readChat(anna, boris.username);

    const seen = { id: expect.any(String), createdAt: expect.any(String), kind: 'text', reactions: [] };
    expect(body).toEqual({
      username: boris.username,
      name: '',
      avatar: null,
      version: 2,
      seenTo: 0,
      request: null,
      messages: [
        { ...seen, number: 1, version: 1, author: anna.username, text: 'from Anna', requestId: expect.any(String) },
        { ...seen, number: 2, version: 2, author: boris.username, text: 'from Boris' },
      ],
      next: null,
    });
    expect((await changes(anna, boris.username, 0)).body.messages).toEqual(body.messages);
  });

  it.each(['?before=x', '?before=-1', '?before=99999999999', '?before=1.5'])('a wrong place is refused: %s', async (query) => {
    expect((await readChat(anna, boris.username, query)).status).toBe(400);
  });

  it.each(['x', '-1', '', '99999999999'])('a wrong number of the last change is refused: «%s»', async (since) => {
    expect((await changes(anna, boris.username, since)).status).toBe(400);
  });
});

describe('what has changed', () => {
  it('[009-AC8] only what came after the last known change', async () => {
    await send(anna, boris.username, 'known');
    const { version } = (await readChat(boris, anna.username)).body;
    await send(anna, boris.username, 'new');

    const { body } = await changes(boris, anna.username, version);

    expect([textsIn(body.messages), body.version, body.more]).toEqual([['new'], 2, false]);
    expect((await changes(boris, anna.username, 2)).body).toEqual({ version: 2, seenTo: 0, request: null, messages: [], gone: [], more: false });
  });

  it('[009-AC10] what was missed comes in parts of 100, in the order of the chat', async () => {
    const sent = Array.from({ length: 55 }, (_, i) => i);
    for (const i of sent) {
      await send(anna, boris.username, `Anna ${i}`);
      await send(boris, anna.username, `Boris ${i}`);
    }

    const first = (await changes(anna, boris.username, 0)).body;
    const second = (await changes(anna, boris.username, first.version)).body;

    expect([first.messages.length, first.more, second.messages.length, second.more]).toEqual([100, true, 10, false]);
    expect(textsIn([...first.messages, ...second.messages])).toEqual(sent.flatMap((i) => [`Anna ${i}`, `Boris ${i}`]));
  });

  it('[009-AC10] no message is skipped while many are sent at once', async () => {
    const seen = new Map<string, number>();
    let version = 0;
    const ask = async () => {
      const { body } = await changes(boris, anna.username, version);
      for (const { id, number } of body.messages as Message[]) seen.set(id, number);
      version = body.version;
    };

    let sending = true;
    const sent = Promise.all(
      Array.from({ length: 40 }, (_, i) => send(i % 2 ? anna : boris, i % 2 ? boris.username : anna.username, `message ${i}`)),
    ).finally(() => (sending = false));
    while (sending) await ask();
    await sent;
    await ask();

    expect([...seen.values()]).toEqual(Array.from({ length: 40 }, (_, i) => i + 1));
  });

  it('[009-AC10] a deleted one is only named', async () => {
    const { id } = (await send(anna, boris.username, 'a secret')).body;
    await emptyMessage(id);

    expect((await changes(boris, anna.username, 1)).body).toMatchObject({ version: 2, messages: [], gone: [id] });
    expect((await readChat(boris, anna.username)).body.messages).toEqual([]);
  });
});

describe('how far a chat was read', () => {
  it('[009-AC39] the other person learns about it, and it never goes back', async () => {
    for (const text of ['one', 'two', 'three']) await send(anna, boris.username, text);

    expect((await markRead(boris, anna.username, 2)).status).toBe(204);
    expect((await changes(anna, boris.username, 3)).body).toMatchObject({ version: 4, seenTo: 2 });

    // an older number, or the same one, changes nothing
    expect((await markRead(boris, anna.username, 1)).status).toBe(204);
    expect((await markRead(boris, anna.username, 2)).status).toBe(204);
    expect((await readChat(anna, boris.username)).body).toMatchObject({ version: 4, seenTo: 2 });
    // it is about the messages of Anna, not about those of Boris
    expect((await readChat(boris, anna.username)).body.seenTo).toBe(0);
  });

  it('[009-AC39] a message that does not exist yet cannot be read', async () => {
    await send(anna, boris.username, 'one');
    await markRead(boris, anna.username, 1000);
    const { number } = (await send(anna, boris.username, 'two')).body;

    expect((await readChat(anna, boris.username)).body.seenTo).toBeLessThan(number);
  });

  it.each([0, -1, 1.5, '1', undefined, 2 ** 31])('a wrong number is refused: %s', async (to) => {
    await send(anna, boris.username);
    expect((await markRead(boris, anna.username, to)).status).toBe(400);
  });

  it('[009-AC42] a third person has only their own chat with each of them', async () => {
    await send(anna, boris.username, 'a secret');
    const vera = await newPerson(app);

    for (const { username } of [anna, boris]) {
      expect((await readChat(vera, username)).body).toMatchObject({ version: 0, messages: [] });
      expect((await changes(vera, username, 0)).body.messages).toEqual([]);
      expect([(await markRead(vera, username, 1)).body]).toEqual([notFound]);
    }
    expect((await chatOf(anna, boris))!.members.map(({ readTo }) => readTo)).toEqual([0, 0]);
  });
});
