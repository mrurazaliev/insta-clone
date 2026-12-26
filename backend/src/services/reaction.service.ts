import type { Prisma } from '../generated/prisma/client.js';
import { nextNumber } from '../lib/inChat.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { isId } from '../validation/parse.js';

// One reaction of a person to a message: the next one replaces it.
export const saveReaction = (accountId: string, messageId: string, emoji: string) =>
  changeReactions(accountId, messageId, (tx) =>
    tx.reaction.upsert({
      where: { messageId_accountId: { messageId, accountId } },
      create: { messageId, accountId, emoji },
      update: { emoji },
    }),
  );

export const removeReaction = (accountId: string, messageId: string) =>
  changeReactions(accountId, messageId, (tx) => tx.reaction.deleteMany({ where: { messageId, accountId } }));

// The message gets a new version, so the other person learns about it (ADR-0016).
async function changeReactions(accountId: string, id: string, change: (tx: Prisma.TransactionClient) => Promise<unknown>) {
  const message =
    isId(id) &&
    (await prisma.message.findFirst({
      where: { id, deletedAt: null, chat: { members: { some: { accountId } } } },
      select: { chatId: true, chat: { select: { waitsForId: true } } },
    }));
  if (!message) throw new ApiError('not_found');
  // it would tell the sender of a request that it was seen (031-AC6)
  if (message.chat.waitsForId === accountId) throw new ApiError('forbidden');

  await prisma.$transaction(async (tx) => {
    const version = await nextNumber(tx, message.chatId);
    // from here nobody else changes the chat, but the message could have been deleted before
    const { count } = await tx.message.updateMany({ where: { id, deletedAt: null }, data: { version } });
    if (count === 0) throw new ApiError('not_found');
    await change(tx);
  });
}
