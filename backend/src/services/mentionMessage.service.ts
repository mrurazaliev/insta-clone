import { randomUUID } from 'node:crypto';
import type { Prisma } from '../generated/prisma/client.js';
import { nextNumber } from '../lib/inChat.js';
import { openTo } from '../lib/openTo.js';
import { openMentionChat } from './chat.service.js';

// Everybody mentioned in a new Story who may see it gets one message with it, in the transaction that publishes it (D10).
export async function sendMentions(tx: Prisma.TransactionClient, authorId: string, storyId: string, accountIds: string[]) {
  for (const accountId of accountIds) {
    if (!(await tx.account.findFirst({ where: { AND: [{ id: authorId }, openTo(accountId)] }, select: { id: true } }))) continue;
    const chatId = await openMentionChat(tx, authorId, accountId);
    if (!chatId) continue;
    const number = await nextNumber(tx, chatId);
    const createdAt = new Date();
    await tx.message.create({
      data: { chatId, authorId, requestId: randomUUID(), kind: 'mention', storyId, number, version: number, createdAt },
    });
    await tx.chat.update({ where: { id: chatId }, data: { lastAt: createdAt } });
  }
}
