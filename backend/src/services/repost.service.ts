import { findOpenAccount } from '../lib/openTo.js';
import { toPart } from '../lib/parts.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import type { Place } from '../validation/place.js';
import { available, gridFields, toGridPost } from './post.service.js';
import { findPost } from './postLike.service.js';

const repostsInPart = 12;

// Reposting or taking it back again changes nothing: the first date stays.
export async function addRepost(accountId: string, postId: string) {
  const { authorId } = await findPost(accountId, postId);
  if (authorId === accountId) throw new ApiError('forbidden');
  await prisma.repost.createMany({ data: { postId, accountId }, skipDuplicates: true });
  return { reposts: await prisma.repost.count({ where: { postId } }), reposted: true };
}

export async function removeRepost(accountId: string, postId: string) {
  await findPost(accountId, postId);
  await prisma.repost.deleteMany({ where: { postId, accountId } });
  return { reposts: await prisma.repost.count({ where: { postId } }), reposted: false };
}

// One part of what this person has reposted, the newest repost first. A place is the date of a repost and its post.
export async function readReposts(viewerId: string, username: string, after: Place) {
  const accountId = await findOpenAccount(username, viewerId);
  const older = after && [{ createdAt: { lt: after.createdAt } }, { createdAt: after.createdAt, postId: { lt: after.id } }];
  const found = await prisma.repost.findMany({
    where: { accountId, post: available(viewerId), OR: older },
    select: { postId: true, createdAt: true, post: { select: gridFields } },
    orderBy: [{ createdAt: 'desc' }, { postId: 'desc' }],
    take: repostsInPart + 1,
  });

  const { shown, next } = toPart(found, repostsInPart, ({ postId }) => postId);
  return { posts: await Promise.all(shown.map(({ post }) => toGridPost(post))), next };
}
