import type { Prisma } from '../generated/prisma/client.js';
import { ApiError } from '../middlewares/errors.js';
import { acceptRequests } from './messageRequests.js';
import { openTo } from './openTo.js';

export const isOpenTo = async (tx: Prisma.TransactionClient, viewerId: string, accountId: string) =>
  !!(await tx.account.findFirst({ where: { AND: [{ id: accountId }, openTo(viewerId)] }, select: { id: true } }));

// May this person write in a chat that exists already? Not while it is a request of theirs. The owner who writes
// accepts it (031-AC9), and so does whoever was let in at the same moment as the request came.
export async function mayWrite(tx: Prisma.TransactionClient, authorId: string, peerId: string, chatId: string) {
  const { waitsForId } = await tx.chat.findUniqueOrThrow({ where: { id: chatId }, select: { waitsForId: true } });
  if (!waitsForId) return true;
  if (waitsForId === peerId && !(await isOpenTo(tx, authorId, peerId))) return false;

  await acceptRequests(tx, { id: chatId });
  return true;
}

// The answer does not tell a declined request from a waiting one (031-AC10).
export async function checkMayWrite(tx: Prisma.TransactionClient, authorId: string, peerId: string, chatId: string) {
  if (!(await mayWrite(tx, authorId, peerId, chatId))) throw new ApiError('reply_awaited');
}
