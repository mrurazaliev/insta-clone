import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');
const { emptyMessage, listChats, markRead, send } = await import('./chats.js');

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Person;
let boris: Person;

beforeEach(async () => {
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
});

type InList = { username: string; unread: boolean; last: { text: string } };
const namesIn = (chats: InList[]) => chats.map(({ username }) => username);

describe('the list of chats', () => {
  it('[009-AC12] the newest first, 20 in a part', async () => {
    const people = await Promise.all(Array.from({ length: 25 }, () => newPerson(app)));
    for (const person of people) await send(person, anna.username);

    const first = (await listChats(anna)).body;
    const second = (await listChats(anna, `?after=${first.next}`)).body;

    expect([first.chats.length, second.chats.length, second.next]).toEqual([20, 5, null]);
    expect(namesIn([...first.chats, ...second.chats])).toEqual(people.map(({ username }) => username).reverse());
  });

  it('[009-AC12] [009-AC45] the beginning of the last message, and exactly these fields', async () => {
    await send(boris, anna.username, 'before');
    await send(anna, boris.username, '👍'.repeat(150));

    expect((await listChats(boris)).body).toEqual({
      chats: [
        { username: anna.username, name: '', avatar: null, unread: true, last: { own: false, kind: 'text', text: '👍'.repeat(100), createdAt: expect.any(String) } },
      ],
      next: null,
    });
    expect((await listChats(anna)).body.chats[0].last.own).toBe(true);
  });

  it('[025-AC7] the name and the avatar of the other person', async () => {
    await send(anna, boris.username);
    await prisma.account.update({ where: { id: anna.id }, data: { name: 'Anna', avatarKey: 'avatars/anna.jpg' } });

    const [chat] = (await listChats(boris)).body.chats;
    expect([chat.username, chat.name]).toEqual([anna.username, 'Anna']);
    expect(chat.avatar).toContain('avatars/anna.jpg');
    expect((await listChats(anna)).body.chats[0]).toMatchObject({ name: '', avatar: null });
  });

  it('[009-AC13] marked only by messages of the other person that were not read', async () => {
    const isUnread = async (person: Person) => (await listChats(person)).body.chats[0].unread;
    const { number } = (await send(anna, boris.username)).body;
    expect([await isUnread(anna), await isUnread(boris)]).toEqual([false, true]);

    await markRead(boris, anna.username, number);
    expect(await isUnread(boris)).toBe(false);

    const { id } = (await send(anna, boris.username, 'again')).body;
    expect(await isUnread(boris)).toBe(true);
    // one's own answer does not hide it, a deleted message does
    await send(boris, anna.username);
    expect(await isUnread(boris)).toBe(true);
    await emptyMessage(id);
    expect(await isUnread(boris)).toBe(false);
  });

  it('[009-AC14] a new message brings its chat to the top', async () => {
    const vera = await newPerson(app);
    await send(boris, anna.username);
    await send(vera, anna.username);
    expect(namesIn((await listChats(anna)).body.chats)).toEqual([vera.username, boris.username]);

    await send(boris, anna.username, 'up');
    expect(namesIn((await listChats(anna)).body.chats)).toEqual([boris.username, vera.username]);
  });

  it('[009-AC42] others do not have the chat, and one without messages is in no list', async () => {
    const vera = await newPerson(app);
    const { id } = (await send(anna, boris.username)).body;
    expect((await listChats(vera)).body).toEqual({ chats: [], next: null });

    await emptyMessage(id);
    expect((await listChats(anna)).body.chats).toEqual([]);
  });

  it('a wrong place is refused', async () => {
    expect((await listChats(anna, '?after=x')).status).toBe(400);
  });
});
