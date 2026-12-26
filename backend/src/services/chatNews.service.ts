import { prisma } from '../prisma.js';
import { readRinging } from './call.service.js';
import { countNew } from './notification.service.js';

// The question of every visible tab every 3 seconds (ADR-0016): in how many chats something was not read,
// a number that grows with every change in any of them, how many requests wait (031), how many new notifications there are (017) and the call that rings now (028).
export async function readNews(accountId: string) {
  const [[news], notifications, call] = await Promise.all([readChatNews(accountId), countNew(accountId), readRinging(accountId)]);
  return { ...news, notifications, call };
}

const readChatNews = (accountId: string) => prisma.$queryRaw<[{ unread: number; mark: number; requests: number }]>`
  SELECT
    count(*) FILTER (WHERE c."waitsForId" IS DISTINCT FROM me."accountId" AND EXISTS (
      SELECT 1 FROM "Message" m
      WHERE m."chatId" = c.id AND m.number > me."readTo" AND m."authorId" <> me."accountId" AND m."deletedAt" IS NULL
    ))::int AS unread,
    count(*) FILTER (WHERE c."waitsForId" = me."accountId" AND NOT c."isDeclined" AND c."lastAt" IS NOT NULL)::int AS requests,
    -- a declined request does not change the version, so it counts here, for the owner only
    coalesce(sum(c.version + CASE WHEN c."waitsForId" = me."accountId" AND c."isDeclined" THEN 1 ELSE 0 END), 0)::int AS mark
  FROM "ChatMember" me JOIN "Chat" c ON c.id = me."chatId"
  WHERE me."accountId" = ${accountId}`;
