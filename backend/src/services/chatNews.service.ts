import { prisma } from '../prisma.js';
import { readIncomingCall } from './call.service.js';
import { countNew } from './notification.service.js';

// The question of every visible tab every 3 seconds (ADR-0016): in how many chats something was not read,
// a number that grows with every change in any of them, how many new notifications there are (017),
// and the call that rings for this person (028).
export async function readNews(accountId: string) {
  const [[news], notifications, call] = await Promise.all([readChatNews(accountId), countNew(accountId), readIncomingCall(accountId)]);
  return { ...news, notifications, call };
}

const readChatNews = (accountId: string) => prisma.$queryRaw<[{ unread: number; mark: number }]>`
  SELECT
    count(*) FILTER (WHERE EXISTS (
      SELECT 1 FROM "Message" m
      WHERE m."chatId" = c.id AND m.number > me."readTo" AND m."authorId" <> me."accountId" AND m."deletedAt" IS NULL
    ))::int AS unread,
    coalesce(sum(c.version), 0)::int AS mark
  FROM "ChatMember" me JOIN "Chat" c ON c.id = me."chatId"
  WHERE me."accountId" = ${accountId}`;
