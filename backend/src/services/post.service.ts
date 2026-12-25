import type { Prisma } from '../generated/prisma/client.js';
import { lockAccount } from '../lib/lockAccount.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { isPostId, type NewPost, type PlaceInFeed, type PlaceOnHome } from '../validation/post.schema.js';
import { fileLink } from './file.service.js';

const postsPerHour = 20;
const hour = 60 * 60_000;
const postsInPart = 10;
const postsInGrid = 12;

// Which posts a person may see: the only place that decides it. Closed accounts (008) will add their rule here.
export const available = { deletedAt: null } satisfies Prisma.PostWhereInput;

const postFields = {
  id: true,
  authorId: true,
  author: { select: { username: true, avatarKey: true } },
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
    authorAvatar: author.avatarKey ? await fileLink(author.avatarKey) : null,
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
const newestFirst = [{ createdAt: 'desc' }, { id: 'desc' }] satisfies Prisma.PostOrderByWithRelationInput[];

const olderThan = (after: PlaceInFeed): Prisma.PostWhereInput =>
  after ? { OR: [{ createdAt: { lt: after.createdAt } }, { createdAt: after.createdAt, id: { lt: after.id } }] } : {};

// `found` has one post more than a part when there is a next one
function cutPart<T extends { id: string; createdAt: Date }>(found: T[], size: number) {
  const shown = found.slice(0, size);
  const last = shown.at(-1);
  return { shown, next: last && found.length > size ? `${last.createdAt.toISOString()}_${last.id}` : null };
}

// First the posts of people the viewer follows and the viewer's own, then the rest (004-AC24).
export async function readFeed(viewerId: string, after: PlaceOnHome) {
  const mine: Prisma.PostWhereInput = {
    author: { OR: [{ id: viewerId }, { followers: { some: { followerId: viewerId } } }] },
  };
  const readGroup = (where: Prisma.PostWhereInput, from: PlaceInFeed, take: number) =>
    prisma.post.findMany({ where: { AND: [available, where, olderThan(from)] }, select: postFields, orderBy: newestFirst, take });

  // one more, to know whether there is a next part
  const wanted = postsInPart + 1;
  const first = after?.group === 'rest' ? [] : await readGroup(mine, after, wanted);
  // the part in which the first group ends is filled up from the second one
  const rest =
    first.length < wanted
      ? await readGroup({ NOT: mine }, after?.group === 'rest' ? after : undefined, wanted - first.length)
      : [];

  const { shown, next } = cutPart([...first, ...rest], postsInPart);
  const group = shown.length > first.length || after?.group === 'rest' ? 'rest' : 'mine';
  return { posts: await Promise.all(shown.map((post) => toPost(post, viewerId))), next: next && `${group}_${next}` };
}

// The posts of one person for the grid of the profile: the small first photo and how many there are.
export async function readGrid(username: string, after: PlaceInFeed) {
  const found = await prisma.post.findMany({
    where: { AND: [available, olderThan(after), { author: { username } }] },
    select: {
      id: true,
      createdAt: true,
      photos: { select: { smallKey: true }, orderBy: { position: 'asc' }, take: 1 },
      _count: { select: { photos: true } },
    },
    orderBy: newestFirst,
    take: postsInGrid + 1,
  });

  const { shown, next } = cutPart(found, postsInGrid);
  const posts = await Promise.all(
    shown.map(async ({ id, photos, _count }) => ({ id, photo: await fileLink(photos[0]!.smallKey), photos: _count.photos })),
  );
  return { posts, next };
}

export async function readPost(viewerId: string, id: string) {
  const post = isPostId(id) && (await prisma.post.findFirst({ where: { AND: [available, { id }] }, select: postFields }));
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
  const own = isPostId(id) && (await prisma.post.findFirst({ where: { id, authorId }, select: { id: true } }));
  if (!own) {
    // a post that this person cannot see is «not found»
    await readPost(authorId, id);
    throw new ApiError('forbidden');
  }
  // the second time changes nothing: the post was deleted in another tab, which is what the person wants
  await prisma.post.updateMany({ where: { id, deletedAt: null }, data: { deletedAt: new Date() } });
}
