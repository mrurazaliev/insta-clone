import type { Prisma } from '../generated/prisma/client.js';

// A request is a chat that waits for the owner of a private account, or was declined by them (031).

// From here on it is an ordinary chat for good. The version grows by two: for the owner a declined chat
// counts as one more in the news (chatNews.service.ts), and the sum has to grow all the same.
export const acceptRequests = (tx: Prisma.TransactionClient, where: Prisma.ChatWhereInput) =>
  tx.chat.updateMany({ where, data: { waitsForId: null, isDeclined: false, version: { increment: 2 } } });

export const acceptFrom = (tx: Prisma.TransactionClient, ownerId: string, senderId: string) =>
  acceptRequests(tx, { waitsForId: ownerId, members: { some: { accountId: senderId } } });
