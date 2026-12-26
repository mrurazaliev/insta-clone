import type { Prisma } from '../generated/prisma/client.js';
import { lockAccount } from '../lib/lockAccount.js';
import { olderThan, toPart } from '../lib/parts.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { isId } from '../validation/parse.js';
import type { Place } from '../validation/place.js';
import type { NewPost, PlaceOnHome } from '../validation/post.schema.js';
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
  _count: { select: { likes: true, comments: true } },
} satisfies Prisma.PostSelect;

type SavedPost = Prisma.PostGetPayload<{ select: typeof postFields }>;

// The one shape of a post in an answer (005-AC67). The links work for 15 minutes.
async function toPost({ authorId, author, photos, _count, ...post }: SavedPost, viewerId: string) {
  const like = await prisma.postLike.findUnique({ where: { postId_accountId: { postId: post.id, accountId: viewerId } } });
  return {
    ...post,
    author: author.username,
    authorAvatar: author.avatarKey ? await fileLink(author.avatarKey) : null,
    own: authorId === viewerId,
    likes: _count.likes,
    liked: like !== null,
    comments: _count.comments,
    photos: await Promise.all(photos.map(({ fileKey }) => fileLink(fileKey))),
  };
}

const captionInChat = 100;

export const postInChat = {
  id: true,
  deletedAt: true,
  author: { select: { username: true } },
  caption: true,
  photos: { select: { smallKey: true }, orderBy: { position: 'asc' }, take: 1 },
} satisfies Prisma.PostSelect;

// What a chat shows of a post; nothing of one that may no longer be seen (009-AC54).
export async function toPostInChat(post: Prisma.PostGetPayload<{ select: typeof postInChat }> | null) {
  if (!post || post.deletedAt) return null;
  const photo = post.photos[0];
  return {
    id: post.id,
    author: post.author.username,
    caption: [...post.caption].slice(0, captionInChat).join(''),
    photo: photo ? await fileLink(photo.smallKey) : null,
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

const newestFirst = [{ createdAt: 'desc' }, { id: 'desc' }] satisfies Prisma.PostOrderByWithRelationInput[];

// my posts and those of people I follow: they come first in the feed, and all the others are in Explore (R-068)
export const byMeOrFollowed = (viewerId: string): Prisma.PostWhereInput => ({
  author: { OR: [{ id: viewerId }, { followers: { some: { followerId: viewerId } } }] },
});

// First the posts of people the viewer follows and the viewer's own, then the rest (004-AC24).
export async function readFeed(viewerId: string, after: PlaceOnHome) {
  const mine = byMeOrFollowed(viewerId);
  const readGroup = (where: Prisma.PostWhereInput, from: Place, take: number) =>
    prisma.post.findMany({ where: { AND: [available, where, olderThan(from)] }, select: postFields, orderBy: newestFirst, take });

  // one more, to know whether there is a next part
  const wanted = postsInPart + 1;
  const first = after?.group === 'rest' ? [] : await readGroup(mine, after, wanted);
  // the part in which the first group ends is filled up from the second one
  const rest =
    first.length < wanted
      ? await readGroup({ NOT: mine }, after?.group === 'rest' ? after : undefined, wanted - first.length)
      : [];

  const { shown, next } = toPart([...first, ...rest], postsInPart, ({ id }) => id);
  const group = shown.length > first.length || after?.group === 'rest' ? 'rest' : 'mine';
  return { posts: await Promise.all(shown.map((post) => toPost(post, viewerId))), next: next && `${group}_${next}` };
}

// One part of a grid, of the posts that suit `where`: the small first photo and how many there are.
export async function readGridPart(where: Prisma.PostWhereInput, after: Place) {
  const found = await prisma.post.findMany({
    where: { AND: [available, olderThan(after), where] },
    select: {
      id: true,
      createdAt: true,
      author: { select: { username: true } },
      photos: { select: { smallKey: true }, orderBy: { position: 'asc' }, take: 1 },
      _count: { select: { photos: true } },
    },
    orderBy: newestFirst,
    take: postsInGrid + 1,
  });

  const { shown, next } = toPart(found, postsInGrid, ({ id }) => id);
  const posts = await Promise.all(
    shown.map(async ({ id, author, photos, _count }) => ({ id, author: author.username, photo: await fileLink(photos[0]!.smallKey), photos: _count.photos })),
  );
  return { posts, next };
}

// the grid of a profile, where everybody knows the author
export async function readGrid(username: string, after: Place) {
  const { posts, next } = await readGridPart({ author: { username } }, after);
  return { posts: posts.map(({ id, photo, photos }) => ({ id, photo, photos })), next };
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
