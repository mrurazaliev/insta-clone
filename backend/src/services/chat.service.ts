import type { Prisma } from '../generated/prisma/client.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { username } from '../validation/auth.schema.js';

const chatsPerHour = 20;
const hour = 60 * 60_000;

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
