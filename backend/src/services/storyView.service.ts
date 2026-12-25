import type { Prisma } from '../generated/prisma/client.js';
import { toPart } from '../lib/parts.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import type { Place } from '../validation/place.js';
import { avatarLink } from './file.service.js';
import { findStory, onStory } from './story.service.js';

const viewersInPart = 20;

// A view and a like are one row, so there is never more than one of each, and a like always has a view (ADR-0015).
// Setting either again changes nothing: the first date stays.
export function addView(viewerId: string, storyId: string) {
  return onForeignStory(viewerId, storyId, async (tx) => {
    await tx.storyView.createMany({ data: { storyId, viewerId }, skipDuplicates: true });
  });
}

export function addLike(viewerId: string, storyId: string) {
  return onForeignStory(viewerId, storyId, async (tx) => {
    await tx.storyView.createMany({ data: { storyId, viewerId }, skipDuplicates: true });
    await tx.storyView.updateMany({ where: { storyId, viewerId, likedAt: null }, data: { likedAt: new Date() } });
  });
}

export function removeLike(viewerId: string, storyId: string) {
  return onForeignStory(viewerId, storyId, async (tx) => {
    await tx.storyView.updateMany({ where: { storyId, viewerId }, data: { likedAt: null } });
  });
}

// The author neither counts as a viewer nor likes their own Story.
function onForeignStory(viewerId: string, storyId: string, work: (tx: Prisma.TransactionClient) => Promise<void>) {
  return onStory(viewerId, storyId, async (tx, { authorId }) => {
    if (authorId === viewerId) throw new ApiError('forbidden');
    await work(tx);
  });
}

// Who has seen the Story, from the last to the first. Only its author may know (R-033).
export async function readViewers(authorId: string, storyId: string, after: Place) {
  const story = await findStory(storyId);
  if (story.authorId !== authorId) throw new ApiError('forbidden');

  const older: Prisma.StoryViewWhereInput = after
    ? { OR: [{ createdAt: { lt: after.createdAt } }, { createdAt: after.createdAt, viewerId: { lt: after.id } }] }
    : {};
  const [views, likes, found] = await Promise.all([
    prisma.storyView.count({ where: { storyId } }),
    prisma.storyView.count({ where: { storyId, likedAt: { not: null } } }),
    prisma.storyView.findMany({
      where: { AND: [{ storyId }, older] },
      select: { viewerId: true, viewer: { select: { username: true, avatarKey: true } }, createdAt: true, likedAt: true },
      orderBy: [{ createdAt: 'desc' }, { viewerId: 'desc' }],
      take: viewersInPart + 1,
    }),
  ]);

  const { shown, next } = toPart(found, viewersInPart, ({ viewerId }) => viewerId);
  const viewers = shown.map(async ({ viewer, likedAt }) => ({
    username: viewer.username,
    avatar: await avatarLink(viewer.avatarKey),
    liked: likedAt !== null,
  }));
  return { views, likes, viewers: await Promise.all(viewers), next };
}
