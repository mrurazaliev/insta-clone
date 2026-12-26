import type { Prisma } from '../generated/prisma/client.js';
import { ApiError } from '../middlewares/errors.js';
import { openTo } from './openTo.js';

// A stranger writes to a private account once, and then waits for an answer (008-AC22). Deleted messages count too.
// Call it inside `lockAccount` of the author: two messages at once must not both be the first.
export async function checkMayWrite(tx: Prisma.TransactionClient, authorId: string, peerId: string, chatId: string) {
  const isOpen = await tx.account.findFirst({ where: { AND: [{ id: peerId }, openTo(authorId)] }, select: { id: true } });
  if (isOpen) return;

  const from = (personId: string) => tx.message.findFirst({ where: { chatId, authorId: personId }, select: { id: true } });
  if ((await from(authorId)) && !(await from(peerId))) throw new ApiError('reply_awaited');
}
