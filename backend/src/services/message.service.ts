import type { Prisma } from '../generated/prisma/client.js';
import { nextNumber } from '../lib/inChat.js';
import { lockAccount } from '../lib/lockAccount.js';
import { ApiError } from '../middlewares/errors.js';
import type { NewMessage } from '../validation/chat.schema.js';
import { findPeer, openChat, pairOf } from './chat.service.js';

const messageFields = {
  id: true,
  number: true,
  version: true,
  authorId: true,
  author: { select: { username: true } },
  kind: true,
  text: true,
  createdAt: true,
  requestId: true,
} satisfies Prisma.MessageSelect;

type SavedMessage = Prisma.MessageGetPayload<{ select: typeof messageFields }>;

// The one shape of a message in an answer. By `requestId` the author finds a message whose answer was lost (009-AC18).
const toMessage = ({ authorId, author, requestId, ...message }: SavedMessage, viewerId: string) => ({
  ...message,
  author: author.username,
  ...(authorId === viewerId && { requestId }),
});

// The same `requestId` again gives the message that is already there: the site repeats a request
// when the answer was lost (ADR-0013).
export async function sendMessage(authorId: string, name: string, { requestId, text }: NewMessage) {
  const peer = await findPeer(authorId, name);

  return lockAccount(authorId, async (tx) => {
    const earlier = await tx.message.findUnique({
      where: { authorId_requestId: { authorId, requestId } },
      select: { ...messageFields, deletedAt: true, chat: { select: { firstId: true, secondId: true } } },
    });
    if (earlier) {
      const { deletedAt, chat, ...saved } = earlier;
      const { firstId, secondId } = pairOf(authorId, peer.id);
      if (chat.firstId !== firstId || chat.secondId !== secondId) throw new ApiError('bad_request');
      if (deletedAt) throw new ApiError('not_found');
      return { message: toMessage(saved, authorId), isNew: false };
    }

    const chatId = await openChat(tx, authorId, peer.id);
    const number = await nextNumber(tx, chatId);
    // taken while the chat is locked, so the times go in the order of the numbers
    const createdAt = new Date();
    const saved = await tx.message.create({
      data: { chatId, authorId, requestId, kind: 'text', text, number, version: number, createdAt },
      select: messageFields,
    });
    await tx.chat.update({ where: { id: chatId }, data: { lastAt: createdAt } });
    return { message: toMessage(saved, authorId), isNew: true };
  });
}
