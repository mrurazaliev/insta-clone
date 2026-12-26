import { randomUUID } from 'node:crypto';
import { prisma } from '../src/prisma.js';
import type { Person } from './posts.js';

// Import this file after the storage of the tests has started.

export const follow = (who: Person, whom: Person) => who.put(`/api/profiles/${whom.username}/follow`);

// An Instant as it lies in the database; not sent yet when there is no `to`.
export async function savedInstant(author: Person, to?: Person[], sentAt = new Date(), createdAt = sentAt) {
  return prisma.instant.create({
    data: {
      authorId: author.id,
      fileKey: randomUUID(),
      ready: true,
      createdAt,
      ...(to && { requestId: randomUUID(), sentAt, recipients: { create: to.map(({ id }) => ({ accountId: id })) } }),
    },
  });
}

export const open = (person: Person, id: string, requestId: string = randomUUID()) => person.post(`/api/instants/${id}/open`, { requestId });

export const waiting = async (person: Person) =>
  (await person.get('/api/instants')).body.authors as { username: string; avatar: string | null; instants: string[] }[];
