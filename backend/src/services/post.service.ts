import type { Prisma } from '../generated/prisma/client.js';
import { lockAccount } from '../lib/lockAccount.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { isId } from '../validation/parse.js';
import type { NewPost, PlaceInFeed } from '../validation/post.schema.js';
import { fileLink } from './file.service.js';

const postsPerHour = 20;
const hour = 60 * 60_000;
const postsInPart = 10;

// Which posts a person may see: the only place that decides it. Closed accounts (008) will add their rule here.
const available = { deletedAt: null } satisfies Prisma.PostWhereInput;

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

// Posts from the newest to the oldest. The next part starts after the last post that was shown,
// so posts that appear or disappear meanwhile change nothing in it.
export async function readFeed(viewerId: string, after: PlaceInFeed) {
  const older: Prisma.PostWhereInput = after
    ? { OR: [{ createdAt: { lt: after.createdAt } }, { createdAt: after.createdAt, id: { lt: after.id } }] }
    : {};
  const found = await prisma.post.findMany({
    where: { AND: [available, older] },
    select: postFields,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    // one more shows whether there is a next part
    take: postsInPart + 1,
  });

  const shown = found.slice(0, postsInPart);
  const last = shown.at(-1);
  return {
    posts: await Promise.all(shown.map((post) => toPost(post, viewerId))),
    next: last && found.length > postsInPart ? `${last.createdAt.toISOString()}_${last.id}` : null,
  };
}

export async function readPost(viewerId: string, id: string) {
  const post = isId(id) && (await prisma.post.findFirst({ where: { AND: [available, { id }] }, select: postFields }));
  if (!post) throw new ApiError('not_found');
  return toPost(post, viewerId);
}

export async function changeCaption(authorId: string, id: string, caption: string) {
  const post = await readPost(authorId, id);
  if (!post.own) throw new ApiError('forbidden');
  // it could have been deleted in another tab a moment ago
  const { count } = await prisma.post.updateMany({ where: { AND: [available, { id }] }, data: { caption } });
  if (count === 0) throw new ApiError('not_found');
  return { ...post, caption };
}

// The post disappears for everybody, its author too, but stays in the database with its files for the archive (016).
export async function hidePost(authorId: string, id: string) {
  const own = isId(id) && (await prisma.post.findFirst({ where: { id, authorId }, select: { id: true } }));
  if (!own) {
    // a post that this person cannot see is «not found»
    await readPost(authorId, id);
    throw new ApiError('forbidden');
  }
  // the second time changes nothing: the post was deleted in another tab, which is what the person wants
  await prisma.post.updateMany({ where: { id, deletedAt: null }, data: { deletedAt: new Date() } });
}
