import { prisma } from '../prisma.js';
import { readRinging } from './call.service.js';

// The question of every visible tab every 3 seconds (ADR-0016): in how many chats something was not read,
// a number that grows with every change in any of them, and the call that rings now.
export async function readNews(accountId: string) {
  const [news] = await prisma.$queryRaw<[{ unread: number; mark: number }]>`
    SELECT
      count(*) FILTER (WHERE EXISTS (
        SELECT 1 FROM "Message" m
        WHERE m."chatId" = c.id AND m.number > me."readTo" AND m."authorId" <> me."accountId" AND m."deletedAt" IS NULL
      ))::int AS unread,
      coalesce(sum(c.version), 0)::int AS mark
    FROM "ChatMember" me JOIN "Chat" c ON c.id = me."chatId"
    WHERE me."accountId" = ${accountId}`;
  return { ...news, call: await readRinging(accountId) };
}
