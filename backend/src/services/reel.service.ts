import { olderThan, toPart } from '../lib/parts.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import type { Place } from '../validation/place.js';
import type { NewReel } from '../validation/reel.schema.js';
import { available, newestFirst, postFields, savePost, toPost } from './post.service.js';

const reelsInPart = 5;

// A Reel is a post with a video. In the feed it takes a frame of 4:5.
export const createReel = (authorId: string, { video, cover, ...data }: NewReel) =>
  savePost(authorId, { ...data, kind: 'video', shape: 'portrait' }, async (tx, postId) => {
    for (const [kind, id] of [['video', video], ['photo', cover]] as const) {
      const { count } = await tx.reelFile.updateMany({ where: { id, ownerId: authorId, kind, ready: true, postId: null }, data: { postId } });
      if (count === 0) throw new ApiError('files_missing');
    }
  });

// All Reels the viewer may see, the viewer's own too, the newest first.
export async function readReels(viewerId: string, after: Place) {
  const found = await prisma.post.findMany({
    where: { AND: [available(viewerId), { kind: 'video' }, olderThan(after)] },
    select: postFields,
    orderBy: newestFirst,
    take: reelsInPart + 1,
  });
  const { shown, next } = toPart(found, reelsInPart, ({ id }) => id);
  return { posts: await Promise.all(shown.map((reel) => toPost(reel, viewerId))), next };
}
