import type { Prisma } from '../generated/prisma/client.js';

export const noteLifetime = 24 * 60 * 60_000;

// Whose notes a person may see: the only place that decides it (037-AC8).
export const visibleNotes = (viewerId: string) =>
  ({
    createdAt: { gt: new Date(Date.now() - noteLifetime) },
    OR: [
      { accountId: viewerId },
      { audience: 'mutual', account: { followers: { some: { followerId: viewerId } }, following: { some: { followedId: viewerId } } } },
      { audience: 'close', account: { followers: { some: { followerId: viewerId, closeFriend: { isNot: null } } } } },
    ],
  }) satisfies Prisma.NoteWhereInput;
