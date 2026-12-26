import type { Prisma } from '../generated/prisma/client.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { isId } from '../validation/parse.js';
import { openFromChat, readStoryForChat } from './story.service.js';

// What a chat shows of a Story: only whose it is, so that it cannot be seen without a view (009-AC66).
// `null` stands for one that this person may no longer open.
export async function toStoryInChat(viewerId: string, storyId: string | null) {
  const story =
    storyId &&
    (await prisma.story.findFirst({ where: openFromChat(viewerId, storyId), select: { author: { select: { username: true } } } }));
  return story ? { author: story.author.username } : null;
}

// The Story of a message, for the two of its chat.
export async function readStoryOfMessage(viewerId: string, messageId: string) {
  const message =
    isId(messageId) &&
    (await prisma.message.findFirst({
      where: { id: messageId, deletedAt: null, chat: { members: { some: { accountId: viewerId } } } },
      select: { storyId: true },
    }));
  if (!message || !message.storyId) throw new ApiError('not_found');
  return readStoryForChat(viewerId, message.storyId);
}

// A text about a Story goes to its author only. Deleting the Story waits for it, or it finds the Story gone.
export async function checkStoryForMessage(tx: Prisma.TransactionClient, storyId: string, peerId: string) {
  await tx.$queryRaw`SELECT 1 FROM "Story" WHERE id = ${storyId} FOR SHARE`;
  // the writer has it open, so it is seen already: only a Story that is gone is refused
  const story = await tx.story.findFirst({ where: openFromChat(peerId, storyId), select: { authorId: true } });
  if (!story) throw new ApiError('attachment_gone');
  if (story.authorId !== peerId) throw new ApiError('bad_request');
}
