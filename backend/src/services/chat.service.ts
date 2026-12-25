import type { Prisma } from '../generated/prisma/client.js';
import { nextNumber } from '../lib/inChat.js';
import { toPart } from '../lib/parts.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { username } from '../validation/auth.schema.js';
import type { Place } from '../validation/place.js';
import { avatarLink } from './profile.service.js';

const chatsPerHour = 20;
const hour = 60 * 60_000;
const chatsInPart = 20;
const peopleInSearch = 20;
const longestName = 64;

// The two of a chat always stand in the same order, so there is one row for them, whoever writes first.
export function pairOf(oneId: string, otherId: string) {
  const [firstId, secondId] = [oneId, otherId].sort() as [string, string];
  return { firstId, secondId };
}

// The person on the other side of a chat. Nobody writes to themselves (009-AC3).
export async function findPeer(accountId: string, name: string) {
  const checked = username.safeParse(name);
  const peer = checked.success && (await prisma.account.findUnique({ where: { username: checked.data }, select: { id: true, username: true } }));
  if (!peer || peer.id === accountId) throw new ApiError('not_found');
  return peer;
}

// Other people whose username begins with the text or whose name has it. The usernames come first:
// a person who is looked for by the exact username is always there.
export async function findPeople(accountId: string, text: string) {
  if (!text || text.length > longestName) return [];

  // these characters have a meaning of their own in a search, here they are only themselves
  const exact = text.replace(/[\\%_]/g, '\\$&');
  const search = (where: Prisma.AccountWhereInput) =>
    prisma.account.findMany({
      where: { ...where, id: { not: accountId } },
      select: { username: true, name: true, avatarKey: true },
      orderBy: { username: 'asc' },
      take: peopleInSearch,
    });
  const byUsername = { username: { startsWith: exact.toLowerCase() } };
  const found = await Promise.all([search(byUsername), search({ name: { contains: exact, mode: 'insensitive' }, NOT: byUsername })]);

  return Promise.all(
    found
      .flat()
      .slice(0, peopleInSearch)
      .map(async ({ avatarKey, ...person }) => ({ ...person, avatar: await avatarLink(avatarKey) })),
  );
}

// The chat of two people, made with the first message. Call it inside `lockAccount` of the one who starts it.
export async function openChat(tx: Prisma.TransactionClient, starterId: string, peerId: string) {
  const firstId_secondId = pairOf(starterId, peerId);
  const existing = await tx.chat.findUnique({ where: { firstId_secondId }, select: { id: true } });
  if (existing) return existing.id;

  const lately = await tx.chat.count({ where: { startedById: starterId, createdAt: { gt: new Date(Date.now() - hour) } } });
  if (lately >= chatsPerHour) throw new ApiError('too_many_requests');

  // the other person may be doing the same: this waits for them and then changes nothing
  const { count } = await tx.chat.createMany({ data: { ...firstId_secondId, startedById: starterId }, skipDuplicates: true });
  const { id } = await tx.chat.findUniqueOrThrow({ where: { firstId_secondId }, select: { id: true } });
  if (count === 1) await tx.chatMember.createMany({ data: [starterId, peerId].map((accountId) => ({ chatId: id, accountId })) });
  return id;
}

// The chats of a person, the one with the newest message first.
export async function listChats(accountId: string, after: Place) {
  const found = await prisma.chat.findMany({
    where: {
      members: { some: { accountId } },
      lastAt: { not: null },
      ...(after && { OR: [{ lastAt: { lt: after.createdAt } }, { lastAt: after.createdAt, id: { lt: after.id } }] }),
    },
    select: {
      id: true,
      lastAt: true,
      members: { select: { accountId: true, readTo: true, account: { select: { username: true } } } },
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

  const chats = shown.flatMap(({ id, members, messages: [last] }) => {
    // the last message may be deleted between two questions to the database
    if (!last) return [];
    const { authorId, text, ...rest } = last;
    const me = members.find((member) => member.accountId === accountId)!;
    const peer = members.find((member) => member.accountId !== accountId)!;
    return {
      username: peer.account.username,
      unread: (newest.get(id) ?? 0) > me.readTo,
      last: { ...rest, own: authorId === accountId, text: text && [...text].slice(0, 100).join('') },
    };
  });
  return { chats, next };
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
  const chat = await prisma.chat.findUnique({ where: { firstId_secondId: pairOf(accountId, peer.id) }, select: { id: true } });
  if (!chat) throw new ApiError('not_found');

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
