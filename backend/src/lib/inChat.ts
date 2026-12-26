import type { Prisma } from '../generated/prisma/client.js';

// Every change in a chat takes the next number of its counter (ADR-0016). The row of the chat stays locked until
// the transaction ends, so a smaller number never appears after a bigger one was read.
// Whoever needs `lockAccount` too takes it first, or two people could wait for each other.
export async function nextNumber(tx: Prisma.TransactionClient, chatId: string) {
  const { version } = await tx.chat.update({ where: { id: chatId }, data: { version: { increment: 1 } }, select: { version: true } });
  return version;
}
