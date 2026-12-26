import { randomUUID } from 'node:crypto';
import type { Prisma } from '../src/generated/prisma/client.js';
import { prisma } from '../src/prisma.js';

// Import this file after the storage of the tests has started.

export const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60_000);

// A file that waits for a Reel, as it lies in the database.
export const waitingReelFile = (ownerId: string, kind: 'photo' | 'video', changes: Partial<Prisma.ReelFileUncheckedCreateInput> = {}) =>
  prisma.reelFile.create({
    data: { ownerId, kind, fileKey: randomUUID(), smallKey: kind === 'photo' ? randomUUID() : null, ready: true, ...changes },
  });

// A Reel as it lies in the database.
export async function savedReel(authorId: string, changes: Partial<Prisma.PostUncheckedCreateInput> = {}) {
  const post = await prisma.post.create({
    data: { authorId, requestId: randomUUID(), kind: 'video', shape: 'portrait', caption: 'a Reel', ...changes },
  });
  const video = await waitingReelFile(authorId, 'video', { postId: post.id, hasSound: true });
  const cover = await waitingReelFile(authorId, 'photo', { postId: post.id });
  return { ...post, video, cover };
}
