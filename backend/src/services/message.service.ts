import type { Prisma } from '../generated/prisma/client.js';
import { nextNumber } from '../lib/inChat.js';
import { lockAccount } from '../lib/lockAccount.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import type { NewMessage } from '../validation/chat.schema.js';
import { isId } from '../validation/parse.js';
import { findPeer, openChat, pairOf, toPerson } from './chat.service.js';
import { deleteFile, fileLink } from './file.service.js';
import { wordsOfNote } from './note.service.js';
import { checkStoryForMessage, toStoryInChat } from './storyMessage.service.js';
import { available, readPostInChat } from './post.service.js';

const messagesInPart = 30;
const changesInPart = 100;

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
  photo: { select: { fileKey: true, width: true, height: true } },
  voice: { select: { fileKey: true, seconds: true, bars: true } },
  postId: true,
  storyId: true,
  note: true,
  reactions: { select: { emoji: true, account: { select: { username: true } } }, orderBy: { accountId: 'asc' } },
} satisfies Prisma.MessageSelect;

type SavedMessage = Prisma.MessageGetPayload<{ select: typeof messageFields }>;

// The one shape of a message in an answer. By `requestId` the author finds a message whose answer was lost (009-AC18).
async function toMessage({ authorId, author, requestId, photo, voice, postId, storyId, note, reactions, ...message }: SavedMessage, viewerId: string) {
  return {
    ...message,
    author: author.username,
    reactions: reactions.map(({ account, emoji }) => ({ author: account.username, emoji })),
    ...(authorId === viewerId && { requestId }),
    // `null` stands for a post or a Story that is no longer available
    ...(message.kind === 'post' && { post: await readPostInChat(viewerId, postId) }),
    ...((message.kind === 'story' || message.kind === 'mention') && { story: await toStoryInChat(viewerId, storyId) }),
    ...(message.kind === 'note' && { note }),
    ...(voice && { voice: { link: await fileLink(voice.fileKey), seconds: voice.seconds, bars: voice.bars } }),
    ...(photo && { photo: { link: await fileLink(photo.fileKey), width: photo.width, height: photo.height } }),
  };
}

// The chat with a person. `version` is read before the messages: what changes in between comes once more
// with the next changes, and nothing is skipped (ADR-0016).
async function findChat(accountId: string, name: string) {
  const peer = await findPeer(accountId, name);
  const chat = await prisma.chat.findUnique({
    where: { firstId_secondId: pairOf(accountId, peer.id) },
    select: { id: true, version: true, waitsForId: true, isDeclined: true, members: { where: { accountId: peer.id }, select: { readTo: true } } },
  });
  // only the owner knows that it is a request (031-AC10)
  const request = chat?.waitsForId === accountId ? (chat.isDeclined ? 'declined' : 'waiting') : null;
  return { peer, id: chat?.id, version: chat?.version ?? 0, seenTo: chat?.members[0]?.readTo ?? 0, request };
}

// The last messages, or those before a number, from old to new. A chat that nobody has started is empty.
export async function readChat(viewerId: string, name: string, before?: number) {
  const { peer, id, version, seenTo, request } = await findChat(viewerId, name);
  const found = id
    ? await prisma.message.findMany({
        where: { chatId: id, deletedAt: null, number: { lt: before } },
        select: messageFields,
        orderBy: { number: 'desc' },
        take: messagesInPart + 1,
      })
    : [];

  const messages = found.slice(0, messagesInPart).reverse();
  return {
    ...(await toPerson(peer)),
    version,
    seenTo,
    request,
    messages: await Promise.all(messages.map((message) => toMessage(message, viewerId))),
    next: found.length > messagesInPart ? messages[0]!.number : null,
  };
}

// What has changed after `since`, in the order of the changes. With `more` the next question starts from `version`.
export async function readChanges(viewerId: string, name: string, since: number) {
  const { id, version, seenTo, request } = await findChat(viewerId, name);
  const found = id
    ? await prisma.message.findMany({
        where: { chatId: id, version: { gt: since, lte: version } },
        select: { ...messageFields, deletedAt: true },
        orderBy: { version: 'asc' },
        take: changesInPart + 1,
      })
    : [];

  const changed = found.slice(0, changesInPart);
  const more = found.length > changesInPart;
  const messages = changed.flatMap(({ deletedAt, ...message }) => (deletedAt ? [] : toMessage(message, viewerId)));
  return {
    version: more ? changed.at(-1)!.version : version,
    seenTo,
    request,
    messages: await Promise.all(messages),
    gone: changed.filter(({ deletedAt }) => deletedAt).map((message) => message.id),
    more,
  };
}

// One message with fresh links, for the two of its chat only.
export async function readMessage(viewerId: string, id: string) {
  const found =
    isId(id) &&
    (await prisma.message.findFirst({
      where: { id, deletedAt: null, chat: { members: { some: { accountId: viewerId } } } },
      select: messageFields,
    }));
  if (!found) throw new ApiError('not_found');
  return toMessage(found, viewerId);
}

// The same `requestId` again gives the message that is already there: the site repeats a request
// when the answer was lost (ADR-0013).
export async function sendMessage(authorId: string, name: string, { requestId, ...content }: NewMessage) {
  const peer = await findPeer(authorId, name);

  const { saved, isNew } = await lockAccount(authorId, async (tx) => {
    const earlier = await tx.message.findUnique({
      where: { authorId_requestId: { authorId, requestId } },
      select: { ...messageFields, deletedAt: true, chat: { select: { firstId: true, secondId: true } } },
    });
    if (earlier) {
      const { deletedAt, chat, ...saved } = earlier;
      const { firstId, secondId } = pairOf(authorId, peer.id);
      if (chat.firstId !== firstId || chat.secondId !== secondId) throw new ApiError('bad_request');
      if (deletedAt) throw new ApiError('not_found');
      return { saved, isNew: false };
    }

    const chatId = await openChat(tx, authorId, peer.id);
    const number = await nextNumber(tx, chatId);
    // taken while the chat is locked, so the times go in the order of the numbers
    const createdAt = new Date();
    const place = { chatId, authorId, requestId, number, version: number, createdAt };
    const { id } = await tx.message.create({ data: { ...place, ...(await toRow(tx, authorId, peer.id, content)) } });
    if (content.photo) await attachPhoto(tx, content.photo, authorId, id);
    if (content.voice) await attachVoice(tx, content, authorId, id);
    await tx.chat.update({ where: { id: chatId }, data: { lastAt: createdAt } });
    return { saved: await tx.message.findUniqueOrThrow({ where: { id }, select: messageFields }), isNew: true };
  });
  return { message: await toMessage(saved, authorId), isNew };
}

// Takes a message away from both. Its emptied row stays, so that the other tab learns about it (D5).
export async function removeMessage(accountId: string, id: string) {
  const message =
    isId(id) &&
    (await prisma.message.findFirst({
      where: { id, chat: { members: { some: { accountId } } } },
      select: { authorId: true, chatId: true },
    }));
  if (!message) throw new ApiError('not_found');
  if (message.authorId !== accountId) throw new ApiError('forbidden');

  const { chatId } = message;
  const file = await prisma.$transaction(async (tx) => {
    const version = await nextNumber(tx, chatId);
    const { count } = await tx.message.updateMany({
      where: { id, deletedAt: null },
      data: { text: null, postId: null, storyId: null, note: null, deletedAt: new Date(), version },
    });
    // it was deleted before, in another tab
    if (count === 0) return null;

    await tx.reaction.deleteMany({ where: { messageId: id } });
    const last = await tx.message.findFirst({
      where: { chatId, deletedAt: null },
      select: { createdAt: true },
      orderBy: { number: 'desc' },
    });
    await tx.chat.update({ where: { id: chatId }, data: { lastAt: last?.createdAt ?? null } });

    const where = { messageId: id };
    const [photo, voice] = [await tx.chatPhoto.findUnique({ where }), await tx.chatVoice.findUnique({ where })];
    // the row waits for the hourly cleaning: it takes the file too when the storage fails now
    const unused = { messageId: null, ready: false };
    if (photo) await tx.chatPhoto.update({ where, data: unused });
    if (voice) await tx.chatVoice.update({ where, data: unused });
    return photo ?? voice;
  });
  if (file) await deleteFile(file.fileKey).catch(() => {});
}

async function toRow(tx: Prisma.TransactionClient, authorId: string, peerId: string, { text, photo, post, story, note, voice }: Omit<NewMessage, 'requestId'>) {
  if (voice) return { kind: 'voice' } as const;
  if (photo) return { kind: 'photo', text } as const;
  if (story) {
    await checkStoryForMessage(tx, story, authorId, peerId);
    return { kind: 'story', storyId: story, text } as const;
  }
  if (note) return { kind: 'note', note: await wordsOfNote(tx, note, authorId, peerId), text } as const;
  if (!post) return { kind: 'text', text } as const;
  if (!(await tx.post.findFirst({ where: { AND: [available(authorId), { id: post }] }, select: { id: true } }))) throw new ApiError('attachment_gone');
  return { kind: 'post', postId: post, text } as const;
}

// Only a photo that is saved and waits for a message can join one.
async function attachPhoto(tx: Prisma.TransactionClient, id: string, ownerId: string, messageId: string) {
  const { count } = await tx.chatPhoto.updateMany({ where: { id, ownerId, ready: true, messageId: null }, data: { messageId } });
  if (count === 0) throw new ApiError('files_missing');
}

// The same for a voice message; the bars come with the message and not with the file.
async function attachVoice(tx: Prisma.TransactionClient, { voice: id, bars }: { voice: string; bars: number[] }, ownerId: string, messageId: string) {
  const { count } = await tx.chatVoice.updateMany({ where: { id, ownerId, ready: true, messageId: null }, data: { messageId, bars } });
  if (count === 0) throw new ApiError('files_missing');
}
