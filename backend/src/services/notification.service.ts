import { Prisma } from '../generated/prisma/client.js';
import { toPart } from '../lib/parts.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import type { filters } from '../validation/notification.schema.js';
import type { Place } from '../validation/place.js';
import { avatarLink } from './file.service.js';
import { available, gridFields, toGridPost } from './post.service.js';
import { readLinks } from './story.service.js';

const notificationsInPart = 20;
// the site shows «99+»
const biggestNumber = 100;

type Kind = 'postLike' | 'postComment' | 'answer' | 'commentLike' | 'repost' | 'storyLike' | 'storyComment' | 'follow' | 'missedCall' | 'missedVideoCall' | 'messageRequest' | 'mention';
type Event = {
  kind: Kind;
  // tells rows with the same date apart; made of ids, but does not show them (R-054)
  key: string;
  actorId: string;
  createdAt: Date;
  postId: string | null;
  storyId: string | null;
  text: string | null;
};

// the database keeps dates without a zone, in UTC
const at = (time: Date) => Prisma.sql`${time.toISOString()}::timestamp`;

// What others have done to this person. Nothing of it is stored a second time, so what was taken back is gone
// from the list and from the number at once (R-094). The list and the number read only this.
const eventsOf = (me: string) => Prisma.sql`(
  SELECT 'postLike' AS kind, l."postId" || ':' || l."accountId" AS id, l."accountId" AS "actorId", l."createdAt",
    l."postId", NULL AS "storyId", NULL AS text
  FROM "Post" p JOIN "PostLike" l ON l."postId" = p.id
  WHERE p."authorId" = ${me} AND l."accountId" <> ${me}
UNION ALL
  -- an answer to me is not a comment too
  SELECT 'postComment', c.id, c."authorId", c."createdAt", c."postId", NULL, c.text
  FROM "Post" p JOIN "PostComment" c ON c."postId" = p.id LEFT JOIN "PostComment" parent ON parent.id = c."parentId"
  WHERE p."authorId" = ${me} AND c."authorId" <> ${me} AND parent."authorId" IS DISTINCT FROM ${me}
UNION ALL
  SELECT 'answer', c.id, c."authorId", c."createdAt", c."postId", NULL, c.text
  FROM "PostComment" parent JOIN "PostComment" c ON c."parentId" = parent.id
  WHERE parent."authorId" = ${me} AND c."authorId" <> ${me}
UNION ALL
  SELECT 'commentLike', l."commentId" || ':' || l."accountId", l."accountId", l."createdAt", c."postId", NULL, NULL
  FROM "PostComment" c JOIN "PostCommentLike" l ON l."commentId" = c.id
  WHERE c."authorId" = ${me} AND l."accountId" <> ${me}
UNION ALL
  SELECT 'repost', r."postId" || ':' || r."accountId", r."accountId", r."createdAt", r."postId", NULL, NULL
  FROM "Post" p JOIN "Repost" r ON r."postId" = p.id
  WHERE p."authorId" = ${me} AND r."accountId" <> ${me}
UNION ALL
  SELECT 'storyLike', v."storyId" || ':' || v."viewerId", v."viewerId", v."likedAt", NULL, v."storyId", NULL
  FROM "Story" s JOIN "StoryView" v ON v."storyId" = s.id
  WHERE s."authorId" = ${me} AND v."viewerId" <> ${me} AND v."likedAt" IS NOT NULL
UNION ALL
  SELECT 'storyComment', c.id, c."authorId", c."createdAt", NULL, c."storyId", c.text
  FROM "Story" s JOIN "StoryComment" c ON c."storyId" = s.id
  WHERE s."authorId" = ${me} AND c."authorId" <> ${me}
UNION ALL
  -- a follow has no date of its own, but its id is a UUID v7, which begins with the milliseconds
  SELECT 'follow', f.id, f."followerId",
    (to_timestamp(('x' || left(replace(f.id, '-', ''), 12))::bit(48)::bigint / 1000.0) AT TIME ZONE 'UTC')::timestamp(3), NULL, NULL, NULL
  FROM "Follow" f
  WHERE f."followedId" = ${me}
UNION ALL
  SELECT CASE m.kind WHEN 'missed_call' THEN 'missedCall' ELSE 'missedVideoCall' END, m.id, m."authorId", m."createdAt", NULL, NULL, NULL
  FROM "ChatMember" mine JOIN "Message" m ON m."chatId" = mine."chatId"
  WHERE mine."accountId" = ${me} AND m."authorId" <> ${me} AND m."deletedAt" IS NULL AND m.kind IN ('missed_call', 'missed_video_call')
UNION ALL
  SELECT 'messageRequest', m.id, m."authorId", m."createdAt", NULL, NULL, NULL
  FROM "Chat" c JOIN LATERAL (
    SELECT * FROM "Message" WHERE "chatId" = c.id AND "deletedAt" IS NULL ORDER BY number DESC LIMIT 1
  ) m ON true
  WHERE c."waitsForId" = ${me} AND NOT c."isDeclined"
UNION ALL
  -- the Story lies in the chat; a request to write has its own row
  SELECT 'mention', m.id, m."authorId", m."createdAt", NULL, NULL, NULL
  FROM "ChatMember" mine JOIN "Chat" c ON c.id = mine."chatId" JOIN "Message" m ON m."chatId" = c.id
  WHERE mine."accountId" = ${me} AND m."authorId" <> ${me} AND m."deletedAt" IS NULL AND m.kind = 'mention'
    AND c."waitsForId" IS DISTINCT FROM ${me}
)`;

const conditionOf = (filter: (typeof filters)[number], me: string) =>
  ({
    following: Prisma.sql`"actorId" IN (SELECT "followedId" FROM "Follow" WHERE "followerId" = ${me})`,
    comments: Prisma.sql`kind IN ('postComment', 'answer', 'storyComment')`,
    follows: Prisma.sql`kind = 'follow'`,
    mentions: Prisma.sql`kind = 'mention'`,
  })[filter];

const findSeen = (accountId: string) => prisma.notificationSeen.findUnique({ where: { accountId } });

// How many have come since the last look.
export async function countNew(accountId: string) {
  const seen = await findSeen(accountId);
  const since = seen ? Prisma.sql`WHERE "createdAt" > ${at(seen.seenTo)}` : Prisma.empty;
  const [{ count }] = await prisma.$queryRaw<[{ count: number }]>`
    SELECT count(*)::int AS count FROM (SELECT 1 FROM ${eventsOf(accountId)} AS event ${since} LIMIT ${biggestNumber}) AS new`;
  return count;
}

// Only forward: an answer to an old look can come after a new one.
export async function markSeen(accountId: string, to: Date) {
  const seenTo = at(new Date(Math.min(to.getTime(), Date.now())));
  await prisma.$executeRaw`
    INSERT INTO "NotificationSeen" ("accountId", "seenTo") VALUES (${accountId}, ${seenTo})
    ON CONFLICT ("accountId") DO UPDATE SET "seenTo" = greatest("NotificationSeen"."seenTo", excluded."seenTo")`;
}

export async function readNotifications(accountId: string, after: Place, filter?: (typeof filters)[number]) {
  const wanted = [
    Prisma.sql`TRUE`,
    ...(after ? [Prisma.sql`("createdAt", key) < (${at(after.createdAt)}, ${after.id})`] : []),
    ...(filter ? [conditionOf(filter, accountId)] : []),
  ];
  const [seen, found] = await Promise.all([
    findSeen(accountId),
    prisma.$queryRaw<Event[]>`
      SELECT * FROM (
        SELECT kind, md5(kind || ':' || id) AS key, "actorId", "createdAt", "postId", "storyId", left(text, 100) AS text
        FROM ${eventsOf(accountId)} AS event
      ) AS row WHERE ${Prisma.join(wanted, ' AND ')}
      ORDER BY "createdAt" DESC, key DESC LIMIT ${notificationsInPart + 1}`,
  ]);
  const { shown, next } = toPart(found, notificationsInPart, ({ key }) => key);
  return { notifications: await toRows(shown, accountId), next, seenTo: seen?.seenTo ?? null };
}

// Who did it and the small photo of what it is about. What this person cannot open, or no longer, has
// neither a photo nor an id (R-091), and a comment there is not shown either (008-AC14).
async function toRows(events: Event[], accountId: string) {
  const idsOf = (name: 'postId' | 'storyId') => [...new Set(events.flatMap((event) => event[name] ?? []))];
  const mine = { where: { followerId: accountId }, select: { id: true } };
  const [people, posts, stories] = await Promise.all([
    prisma.account.findMany({
      where: { id: { in: events.map(({ actorId }) => actorId) } },
      select: { id: true, username: true, avatarKey: true, isPrivate: true, followers: mine, requestsReceived: mine },
    }),
    prisma.post.findMany({ where: { AND: [available(accountId), { id: { in: idsOf('postId') } }] }, select: gridFields }),
    Promise.all(idsOf('storyId').map(async (id) => [id, await storyPhoto(accountId, id)] as const)),
  ]);

  const persons = new Map(people.map((person) => [person.id, person]));
  const photos = new Map([...stories, ...(await Promise.all(posts.map(async (post) => [post.id, (await toGridPost(post)).photo] as const)))]);

  return Promise.all(
    events.map(async ({ kind, key, actorId, createdAt, postId, storyId, text }) => {
      const { username, avatarKey, isPrivate, followers, requestsReceived } = persons.get(actorId)!;
      const photo = photos.get(postId ?? storyId ?? '') ?? null;
      // these are not about a publication
      const follow = { followed: followers.length > 0, requested: requestsReceived.length > 0, isPrivate };
      const isAvailable = ['follow', 'missedCall', 'missedVideoCall', 'messageRequest', 'mention'].includes(kind) || photo !== null;
      return { key, kind, username, avatar: await avatarLink(avatarKey), createdAt, text: isAvailable ? text : null, postId: isAvailable ? postId : null, photo, available: isAvailable, ...(kind === 'follow' && { follow }) };
    }),
  );
}

// `readLinks` decides whether this person can still see the Story: the rule is there alone (ADR-0015).
async function storyPhoto(accountId: string, storyId: string) {
  try {
    const { file, cover } = await readLinks(accountId, storyId);
    return cover ?? file;
  } catch (error) {
    if (error instanceof ApiError && error.code === 'not_found') return null;
    throw error;
  }
}
