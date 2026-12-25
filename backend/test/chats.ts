import { randomUUID } from 'node:crypto';
import { prisma } from '../src/prisma.js';
import type { Person } from './posts.js';

// Import this file after the storage of the tests has started.

export const send = (person: Person, to: string, text: unknown = 'Hello', changes: object = {}) =>
  person.post(`/api/chats/with/${to}/messages`, { requestId: randomUUID(), text, ...changes });

// the chat of two people as it lies in the database
export const chatOf = (one: Person, two: Person) => {
  const [firstId, secondId] = [one.id, two.id].sort() as [string, string];
  return prisma.chat.findUnique({
    where: { firstId_secondId: { firstId, secondId } },
    include: { messages: { orderBy: { number: 'asc' } }, members: true },
  });
};

export const textsOf = async (one: Person, two: Person) => (await chatOf(one, two))?.messages.map(({ text }) => text) ?? [];
