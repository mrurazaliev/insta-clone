import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/prisma.js';
import { changes, emptyMessage, news, readChat, send } from './chats.js';
import { uniqueAddress } from './helpers.js';
import { newPerson, type Person } from './posts.js';

// every account signs up from its own address
vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Person;
let boris: Person;
let id: string;

beforeEach(async () => {
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
  id = (await send(anna, boris.username)).body.id;
});

const react = (person: Person, emoji: unknown, message = id) => person.put(`/api/messages/${message}/reaction`, { emoji });
const remove = (person: Person, message = id) => person.delete(`/api/messages/${message}/reaction`);
const reactionsOf = async (person: Person, name: string) => (await readChat(person, name)).body.messages[0].reactions;

describe('reactions', () => {
  it('[009-AC29] each of the two reacts, and the other learns it with the changes', async () => {
    expect(await reactionsOf(boris, anna.username)).toEqual([]);
    const { version } = (await readChat(anna, boris.username)).body;
    const { mark, unread } = await news(anna);

    expect((await react(boris, '❤️')).status).toBe(204);
    expect((await react(anna, '👍')).status).toBe(204);

    const { messages } = (await changes(anna, boris.username, version)).body;
    expect(messages).toHaveLength(1);
    expect(messages[0].reactions).toHaveLength(2);
    expect(messages[0].reactions).toEqual(
      expect.arrayContaining([
        { author: boris.username, emoji: '❤️' },
        { author: anna.username, emoji: '👍' },
      ]),
    );
    const after = await news(anna);
    expect(after.mark).toBeGreaterThan(mark);
    // it is not a new message
    expect(after.unread).toBe(unread);
  });

  it('[009-AC31] one reaction of a person: the next one replaces it, and it can be removed', async () => {
    await react(boris, '❤️');
    await react(boris, '😂');
    expect(await reactionsOf(anna, boris.username)).toEqual([{ author: boris.username, emoji: '😂' }]);

    const { version } = (await readChat(anna, boris.username)).body;
    expect((await remove(boris)).status).toBe(204);
    expect((await changes(anna, boris.username, version)).body.messages[0].reactions).toEqual([]);
    // also when there is nothing to remove
    expect((await remove(boris)).status).toBe(204);
  });

  it('[009-AC31] two at the same time leave one', async () => {
    const answers = await Promise.all(['❤️', '😂', '😮', '👍'].map((emoji) => react(boris, emoji)));
    expect(answers.map(({ status }) => status)).toEqual([204, 204, 204, 204]);
    expect(await reactionsOf(anna, boris.username)).toHaveLength(1);
  });

  it.each(['🇺🇿', '👍🏽', '👨‍👩‍👧', '❤️'])('[009-AC32] %s is one emoji', async (emoji) => {
    expect((await react(boris, emoji)).status).toBe(204);
    expect(await reactionsOf(anna, boris.username)).toEqual([{ author: boris.username, emoji }]);
  });

  it.each(['', 'a', '1', '👍👍', ' 👍', '👍!', '<b>', 5, null, undefined, ['👍'], '👍'.repeat(5000)])(
    '[009-AC32] %j is refused',
    async (emoji) => {
      expect((await react(boris, emoji)).status).toBe(400);
      expect(await reactionsOf(anna, boris.username)).toEqual([]);
    },
  );

  it('[009-AC42] a third person gets the same answer as for a message that does not exist', async () => {
    const vera = await newPerson(app);
    await react(boris, '❤️');
    for (const message of [id, randomUUID(), 'not-an-id']) {
      for (const answer of [await react(vera, '👍', message), await remove(vera, message)]) {
        expect(answer.status).toBe(404);
        expect(answer.body.code).toBe('not_found');
      }
    }
    expect(await reactionsOf(anna, boris.username)).toEqual([{ author: boris.username, emoji: '❤️' }]);
  });

  it('[009-AC37] a deleted message takes no reaction', async () => {
    await emptyMessage(id);
    expect((await react(boris, '❤️')).status).toBe(404);
    expect((await remove(boris)).status).toBe(404);
    expect(await prisma.reaction.count({ where: { messageId: id } })).toBe(0);
  });

  it('[009-AC22] 60 a minute from one account, set and removed together', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 31; i++) {
      statuses.push((await react(boris, '❤️')).status, (await remove(boris)).status);
    }
    expect(statuses.filter((status) => status === 204)).toHaveLength(60);
    expect(statuses.slice(60)).toEqual([429, 429]);
    expect((await react(anna, '👍')).status).toBe(204);
  });

  it('[009-AC22] 180 a minute from one address', async () => {
    const address = uniqueAddress();
    const people = await Promise.all(Array.from({ length: 4 }, () => newPerson(app)));
    const statuses: number[] = [];
    for (const person of people) {
      for (let i = 0; i < 50; i++) statuses.push((await remove(person).set('X-Forwarded-For', address)).status);
    }
    expect(statuses.filter((status) => status === 404)).toHaveLength(180);
    expect(statuses.filter((status) => status === 429)).toHaveLength(20);
  });
});
