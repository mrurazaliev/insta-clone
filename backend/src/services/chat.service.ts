import type { Prisma } from '../generated/prisma/client.js';
import { nextNumber } from '../lib/inChat.js';
import { checkMayWrite, isOpenTo, mayWrite } from '../lib/mayWrite.js';
import { acceptRequests } from '../lib/messageRequests.js';
import { toPart } from '../lib/parts.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { username } from '../validation/auth.schema.js';
import type { Place } from '../validation/place.js';
import { avatarLink } from './file.service.js';

const chatsPerHour = 20;
const hour = 60 * 60_000;
const chatsInPart = 20;

// The two of a chat always stand in the same order, so there is one row for them, whoever writes first.
export function pairOf(oneId: string, otherId: string) {
  const [firstId, secondId] = [oneId, otherId].sort() as [string, string];
  return { firstId, secondId };
}

const personFields = { username: true, name: true, avatarKey: true } satisfies Prisma.AccountSelect;

// How the other person is shown in a chat and in the list.
export const toPerson = async ({ username, name, avatarKey }: Prisma.AccountGetPayload<{ select: typeof personFields }>) => ({
  username,
  name,
  avatar: await avatarLink(avatarKey),
});

// The person on the other side of a chat. Nobody writes to themselves (009-AC3).
export async function findPeer(accountId: string, name: string) {
  const checked = username.safeParse(name);
  const peer =
    checked.success && (await prisma.account.findUnique({ where: { username: checked.data }, select: { id: true, ...personFields } }));
  if (!peer || peer.id === accountId) throw new ApiError('not_found');
  return peer;
}

// The chat of two people, made with the first message, if this person may write in it. Call it inside `lockAccount`
// of the one who writes: two messages at once must not both be the first.
export async function openChat(tx: Prisma.TransactionClient, starterId: string, peerId: string) {
  const firstId_secondId = pairOf(starterId, peerId);
  const existing = await tx.chat.findUnique({ where: { firstId_secondId }, select: { id: true } });
  if (existing) {
    await checkMayWrite(tx, starterId, peerId, existing.id);
    return existing.id;
  }

  const lately = await tx.chat.count({ where: { startedById: starterId, createdAt: { gt: new Date(Date.now() - hour) } } });
  if (lately >= chatsPerHour) throw new ApiError('too_many_requests');

  return createChat(tx, starterId, peerId, starterId);
}

// A chat started by a mention has no starter, so the limit of new chats does not count it (D11).
// Nothing when a request to this person waits already or was declined (031-AC4).
export async function openMentionChat(tx: Prisma.TransactionClient, authorId: string, peerId: string) {
  const existing = await tx.chat.findUnique({ where: { firstId_secondId: pairOf(authorId, peerId) }, select: { id: true } });
  if (!existing) return createChat(tx, authorId, peerId, null);
  return (await mayWrite(tx, authorId, peerId, existing.id)) ? existing.id : null;
}

async function createChat(tx: Prisma.TransactionClient, authorId: string, peerId: string, startedById: string | null) {
  const firstId_secondId = pairOf(authorId, peerId);
  // a stranger only asks a private account (031-AC1)
  const waitsForId = (await isOpenTo(tx, authorId, peerId)) ? null : peerId;
  // the other person may be doing the same: this waits for them and then changes nothing
  const { count } = await tx.chat.createMany({ data: { ...firstId_secondId, startedById, waitsForId }, skipDuplicates: true });
  const { id } = await tx.chat.findUniqueOrThrow({ where: { firstId_secondId }, select: { id: true } });
  if (count === 1) await tx.chatMember.createMany({ data: [authorId, peerId].map((accountId) => ({ chatId: id, accountId })) });
  // the other one was the first
  else await mayWrite(tx, authorId, peerId, id);
  return id;
}

// The chats of a person, the one with the newest message first, or the requests that wait for them.
export async function listChats(accountId: string, after: Place, requests: boolean) {
  const found = await prisma.chat.findMany({
    where: {
      members: { some: { accountId } },
      lastAt: { not: null },
      AND: [
        requests ? { waitsForId: accountId, isDeclined: false } : { OR: [{ waitsForId: null }, { waitsForId: { not: accountId } }] },
        after ? { OR: [{ lastAt: { lt: after.createdAt } }, { lastAt: after.createdAt, id: { lt: after.id } }] } : {},
      ],
    },
    select: {
      id: true,
      lastAt: true,
      members: { select: { accountId: true, readTo: true, account: { select: personFields } } },
      messages: {
        where: { deletedAt: null },
        select: { authorId: true, kind: true, text: true, createdAt: true },
        orderBy: { number: 'desc' },
        take: 1,
      },
    },
    orderBy: [{ lastAt: 'desc' }, { id: 'desc' }],
    take: chatsInPart + 1,
  });
  const rows = found.map((chat) => ({ ...chat, createdAt: chat.lastAt! }));
  const { shown, next } = toPart(rows, chatsInPart, ({ id }) => id);
  const newest = await newestOfOthers(accountId, shown.map(({ id }) => id));

  const chats = shown.flatMap(async ({ id, members, messages: [last] }) => {
    // the last message may be deleted between two questions to the database
    if (!last) return [];
    const { authorId, text, ...rest } = last;
    const me = members.find((member) => member.accountId === accountId)!;
    const peer = members.find((member) => member.accountId !== accountId)!;
    return {
      ...(await toPerson(peer.account)),
      unread: (newest.get(id) ?? 0) > me.readTo,
      last: { ...rest, own: authorId === accountId, text: text && [...text].slice(0, 100).join('') },
    };
  });
  return { chats: (await Promise.all(chats)).flat(), next };
}

// The number of the last message of the other person in each chat.
async function newestOfOthers(accountId: string, chatIds: string[]) {
  const found = await prisma.message.groupBy({
    by: ['chatId'],
    where: { chatId: { in: chatIds }, authorId: { not: accountId }, deletedAt: null },
    _max: { number: true },
  });
  return new Map(found.map(({ chatId, _max }) => [chatId, _max.number]));
}

// Everything up to this number was seen. The other person learns about it, so it is a change of the chat too.
export async function markRead(accountId: string, name: string, to: number) {
  const peer = await findPeer(accountId, name);
  const chat = await prisma.chat.findUnique({ where: { firstId_secondId: pairOf(accountId, peer.id) }, select: { id: true, waitsForId: true } });
  if (!chat) throw new ApiError('not_found');
  // the sender of a request does not learn that it was seen (031-AC6)
  if (chat.waitsForId === accountId) return;

  const where = { chatId_accountId: { chatId: chat.id, accountId } };
  const { readTo } = await prisma.chatMember.findUniqueOrThrow({ where, select: { readTo: true } });
  if (to <= readTo) return;

  await prisma.$transaction(async (tx) => {
    const version = await nextNumber(tx, chat.id);
    // every later message has a bigger number, so what does not exist yet is never read
    await tx.chatMember.updateMany({
      where: { chatId: chat.id, accountId, readTo: { lt: Math.min(to, version) } },
      data: { readTo: Math.min(to, version) },
    });
  });
}

export async function acceptRequest(ownerId: string, name: string) {
  const { id } = await findPeer(ownerId, name);
  const where = { ...pairOf(ownerId, id), waitsForId: ownerId, isDeclined: false };
  const { count } = await prisma.$transaction((tx) => acceptRequests(tx, where));
  // it was answered in another tab
  if (count === 0) throw new ApiError('not_found');
}

// The sender is not told, so the version stays: they would see it grow. The owner's tabs learn from their news.
export async function declineRequest(ownerId: string, name: string) {
  const { id } = await findPeer(ownerId, name);
  const { count } = await prisma.chat.updateMany({
    where: { ...pairOf(ownerId, id), waitsForId: ownerId, isDeclined: false },
    data: { isDeclined: true },
  });
  if (count === 0) throw new ApiError('not_found');
}
