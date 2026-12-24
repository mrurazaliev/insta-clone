import type { Prisma } from '../generated/prisma/client.js';
import { lockAccount } from '../lib/lockAccount.js';
import { ApiError } from '../middlewares/errors.js';
import type { NewPost } from '../validation/post.schema.js';
import { fileLink } from './file.service.js';

const postsPerHour = 20;
const hour = 60 * 60_000;

const postFields = {
  id: true,
  authorId: true,
  author: { select: { username: true } },
  shape: true,
  caption: true,
  createdAt: true,
  photos: { select: { fileKey: true }, orderBy: { position: 'asc' } },
} satisfies Prisma.PostSelect;

type SavedPost = Prisma.PostGetPayload<{ select: typeof postFields }>;

// The one shape of a post in an answer (005-AC67). The links work for 15 minutes.
async function toPost({ authorId, author, photos, ...post }: SavedPost, viewerId: string) {
  return {
    ...post,
    author: author.username,
    own: authorId === viewerId,
    photos: await Promise.all(photos.map(({ fileKey }) => fileLink(fileKey))),
  };
}

// The post and its photos are saved together or not at all. The same `requestId` again gives the post
// that is already there: the site repeats a request when the answer was lost (ADR-0013).
export async function createPost(authorId: string, { requestId, photos, ...data }: NewPost) {
  const { saved, isNew } = await lockAccount(authorId, async (tx) => {
    const earlier = await tx.post.findUnique({
      where: { authorId_requestId: { authorId, requestId } },
      select: { ...postFields, deletedAt: true },
    });
    if (earlier) {
      const { deletedAt, ...saved } = earlier;
      if (deletedAt) throw new ApiError('not_found');
      return { saved, isNew: false };
    }

    const lately = await tx.post.count({ where: { authorId, createdAt: { gt: new Date(Date.now() - hour) } } });
    if (lately >= postsPerHour) throw new ApiError('too_many_requests');

    const { id } = await tx.post.create({ data: { ...data, authorId, requestId } });
    for (const [position, photoId] of photos.entries()) {
      const { count } = await tx.photo.updateMany({
        where: { id: photoId, ownerId: authorId, shape: data.shape, ready: true, postId: null },
        data: { postId: id, position },
      });
      if (count === 0) throw new ApiError('photos_missing');
    }
    return { saved: await tx.post.findUniqueOrThrow({ where: { id }, select: postFields }), isNew: true };
  });

  return { post: await toPost(saved, authorId), isNew };
}
