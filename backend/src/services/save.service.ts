import { toPart } from '../lib/parts.js';
import { prisma } from '../prisma.js';
import type { Place } from '../validation/place.js';
import { available, gridFields, toGridPost } from './post.service.js';
import { findPost } from './postLike.service.js';

const savedInPart = 12;

// Saving or taking it back again changes nothing: the first date stays.
export async function savePost(accountId: string, postId: string) {
  await findPost(accountId, postId);
  await prisma.savedPost.createMany({ data: { postId, accountId }, skipDuplicates: true });
  return { saved: true };
}

export async function unsavePost(accountId: string, postId: string) {
  await findPost(accountId, postId);
  await prisma.savedPost.deleteMany({ where: { postId, accountId } });
  return { saved: false };
}

// One part of what this person has saved, the last saved first. A place is the date of saving and the post.
export async function readSaved(accountId: string, after: Place) {
  const older = after && [{ createdAt: { lt: after.createdAt } }, { createdAt: after.createdAt, postId: { lt: after.id } }];
  const found = await prisma.savedPost.findMany({
    where: { accountId, post: available(accountId), OR: older },
    select: { postId: true, createdAt: true, post: { select: gridFields } },
    orderBy: [{ createdAt: 'desc' }, { postId: 'desc' }],
    take: savedInPart + 1,
  });

  const { shown, next } = toPart(found, savedInPart, ({ postId }) => postId);
  return { posts: await Promise.all(shown.map(({ post }) => toGridPost(post))), next };
}
