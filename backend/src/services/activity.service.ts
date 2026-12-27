import { toPart } from '../lib/parts.js';
import { prisma } from '../prisma.js';
import type { Place } from '../validation/place.js';
import { available, gridFields, toGridPost } from './post.service.js';

const likesInPart = 12;
const commentsInPart = 20;

const olderLike = (after: Place) =>
  after && [{ createdAt: { lt: after.createdAt } }, { createdAt: after.createdAt, postId: { lt: after.id } }];

// Likes of this person, the last liked first. Only posts that are still open to them.
export async function readLiked(accountId: string, after: Place) {
  const found = await prisma.postLike.findMany({
    where: { accountId, post: available(accountId), OR: olderLike(after) },
    select: { postId: true, createdAt: true, post: { select: gridFields } },
    orderBy: [{ createdAt: 'desc' }, { postId: 'desc' }],
    take: likesInPart + 1,
  });

  const { shown, next } = toPart(found, likesInPart, ({ postId }) => postId);
  return { posts: await Promise.all(shown.map(({ post }) => toGridPost(post))), next };
}

// Comments of this person, the last written first. A comment of a post that is gone is left out.
export async function readCommented(accountId: string, after: Place) {
  const older = after && [{ createdAt: { lt: after.createdAt } }, { createdAt: after.createdAt, id: { lt: after.id } }];
  const found = await prisma.postComment.findMany({
    where: { authorId: accountId, post: available(accountId), OR: older },
    select: { id: true, text: true, createdAt: true, post: { select: gridFields } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: commentsInPart + 1,
  });

  const { shown, next } = toPart(found, commentsInPart, ({ id }) => id);
  return {
    comments: await Promise.all(shown.map(async ({ id, text, createdAt, post }) => ({ id, text, createdAt, post: await toGridPost(post) }))),
    next,
  };
}
