import { randomUUID } from 'node:crypto';
import { prisma } from '../src/prisma.js';
import { uniqueAddress } from './helpers.js';
import type { Person } from './posts.js';

// Import this file after the storage of the tests has started.

export const send = (person: Person, to: string, text: unknown = 'Hello', changes: object = {}) =>
  person
    .post(`/api/chats/with/${to}/messages`, { requestId: randomUUID(), text, ...changes })
    // the limit of one address is for the test that is about it
    .set('X-Forwarded-For', uniqueAddress());

// the chat of two people as it lies in the database
export const chatOf = (one: Person, two: Person) => {
  const [firstId, secondId] = [one.id, two.id].sort() as [string, string];
  return prisma.chat.findUnique({
    where: { firstId_secondId: { firstId, secondId } },
    include: { messages: { orderBy: { number: 'asc' } }, members: true },
  });
};

export const textsOf = async (one: Person, two: Person) => (await chatOf(one, two))?.messages.map(({ text }) => text) ?? [];

export const readChat = (person: Person, name: string, query = '') => person.get(`/api/chats/with/${name}${query}`);
export const changes = (person: Person, name: string, since: unknown) => person.get(`/api/chats/with/${name}/changes?since=${since}`);
export const listChats = (person: Person, query = '') => person.get(`/api/chats${query}`);
export const news = async (person: Person) => (await person.get('/api/chats/news')).body as { unread: number; mark: number; notifications: number; requests: number; call: unknown };
export const markRead = (person: Person, name: string, to: unknown) => person.put(`/api/chats/with/${name}/read`, { to });

// Deleting through the site comes later; this is what it leaves in the database.
export async function emptyMessage(id: string) {
  const { chatId } = await prisma.message.findUniqueOrThrow({ where: { id } });
  const { version } = await prisma.chat.update({ where: { id: chatId }, data: { version: { increment: 1 } } });
  await prisma.message.update({ where: { id }, data: { text: null, deletedAt: new Date(), version } });
  const last = await prisma.message.findFirst({ where: { chatId, deletedAt: null }, orderBy: { number: 'desc' } });
  await prisma.chat.update({ where: { id: chatId }, data: { lastAt: last?.createdAt ?? null } });
}
