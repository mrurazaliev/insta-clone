import { randomUUID } from 'node:crypto';
import type { Prisma } from '../src/generated/prisma/client.js';
import { prisma } from '../src/prisma.js';

// Import this file after the storage of the tests has started.

export const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60_000);

// A file that waits for a Story, as it lies in the database.
export const waitingFile = (ownerId: string, changes: Partial<Prisma.StoryFileUncheckedCreateInput> = {}) =>
  prisma.storyFile.create({ data: { ownerId, kind: 'photo', fileKey: randomUUID(), ready: true, ...changes } });

// A Story with a photo, as it lies in the database.
export async function savedStory(authorId: string, changes: Partial<Prisma.StoryUncheckedCreateInput> = {}) {
  const story = await prisma.story.create({ data: { authorId, requestId: randomUUID(), color: '#102030', ...changes } });
  return { ...story, file: await waitingFile(authorId, { storyId: story.id }) };
}

// Everybody sees the Stories of everybody, so those of other tests must not be there.
export async function deleteStories() {
  await prisma.highlightStory.deleteMany();
  await prisma.highlight.deleteMany();
  await prisma.storyComment.deleteMany();
  await prisma.storyView.deleteMany();
  await prisma.storyMention.deleteMany();
  await prisma.storyFile.deleteMany();
  await prisma.story.deleteMany();
}

// The row has only the people one follows.
export const follow = (followerId: string, people: { id: string }[]) =>
  prisma.follow.createMany({ data: people.map(({ id: followedId }) => ({ followerId, followedId })) });

export const watch = (storyId: string, viewerId: string, changes: Partial<Prisma.StoryViewUncheckedCreateInput> = {}) =>
  prisma.storyView.create({ data: { storyId, viewerId, ...changes } });
