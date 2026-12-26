import type { Prisma } from '../generated/prisma/client.js';
import { lockAccount } from '../lib/lockAccount.js';
import { findOpenAccount, openTo } from '../lib/openTo.js';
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

// Which posts a person may see: the only place that decides it.
export const available = (viewerId: string) => ({ deletedAt: null, author: openTo(viewerId) }) satisfies Prisma.PostWhereInput;

export const postFields = {
  id: true,
  authorId: true,
  author: { select: { username: true, avatarKey: true } },
  shape: true,
  caption: true,
  createdAt: true,
  photos: { select: { fileKey: true }, orderBy: { position: 'asc' } },
  _count: { select: { likes: true, comments: true } },
  reelFiles: { select: { kind: true, fileKey: true, hasSound: true } },
} satisfies Prisma.PostSelect;

type SavedPost = Prisma.PostGetPayload<{ select: typeof postFields }>;

// The one shape of a post in an answer (005-AC67). The links work for 15 minutes.
export async function toPost({ authorId, author, photos, _count, reelFiles, ...post }: SavedPost, viewerId: string) {
  const like = await prisma.postLike.findUnique({ where: { postId_accountId: { postId: post.id, accountId: viewerId } } });
  return {
    ...post,
    author: author.username,
    authorAvatar: author.avatarKey ? await fileLink(author.avatarKey) : null,
    own: authorId === viewerId,
    likes: _count.likes,
    liked: like !== null,
    comments: _count.comments,
    // the cover of a Reel stands where the photos of a post do, so whoever knows nothing about videos shows a picture
    photos: await Promise.all([...photos, ...reelFiles.filter(({ kind }) => kind === 'photo')].map(({ fileKey }) => fileLink(fileKey))),
    video: await toVideo(reelFiles.find(({ kind }) => kind === 'video')),
  };
}

const captionInChat = 100;

const postInChat = {
  id: true,
  author: { select: { username: true } },
  caption: true,
  photos: { select: { smallKey: true }, orderBy: { position: 'asc' }, take: 1 },
  // the cover of a Reel
  reelFiles: { where: { kind: 'photo' }, select: { smallKey: true } },
} satisfies Prisma.PostSelect;

// What a chat shows of a post; nothing of one that this person may not see, or no longer (009-AC54, 008-AC14).
export async function readPostInChat(viewerId: string, id: string | null) {
  const post = id && (await prisma.post.findFirst({ where: { AND: [available(viewerId), { id }] }, select: postInChat }));
  if (!post) return null;
  const smallKey = (post.photos[0] ?? post.reelFiles[0])?.smallKey;
  return {
    id: post.id,
    author: post.author.username,
    caption: [...post.caption].slice(0, captionInChat).join(''),
    photo: smallKey ? await fileLink(smallKey) : null,
  };
}

const toVideo = async (file?: { fileKey: string; hasSound: boolean }) =>
  file ? { link: await fileLink(file.fileKey), hasSound: file.hasSound } : null;

export const createPost = (authorId: string, { photos, ...data }: NewPost) =>
  savePost(authorId, data, async (tx, postId) => {
    for (const [position, photoId] of photos.entries()) {
      const { count } = await tx.photo.updateMany({
        where: { id: photoId, ownerId: authorId, shape: data.shape, ready: true, postId: null },
        data: { postId, position },
      });
      if (count === 0) throw new ApiError('photos_missing');
    }
  });

type PostData = Pick<Prisma.PostUncheckedCreateInput, 'requestId' | 'shape' | 'caption' | 'kind'>;

// A post or a Reel and its files are saved together or not at all. The same `requestId` again gives the post
// that is already there: the site repeats a request when the answer was lost (ADR-0013).
export async function savePost(authorId: string, data: PostData, addFiles: (tx: Prisma.TransactionClient, postId: string) => Promise<void>) {
  const { saved, isNew } = await lockAccount(authorId, async (tx) => {
    const earlier = await tx.post.findUnique({
      where: { authorId_requestId: { authorId, requestId: data.requestId } },
      select: { ...postFields, deletedAt: true },
    });
    if (earlier) {
      const { deletedAt, ...saved } = earlier;
      if (deletedAt) throw new ApiError('not_found');
      return { saved, isNew: false };
    }

    const lately = await tx.post.count({ where: { authorId, createdAt: { gt: new Date(Date.now() - hour) } } });
    if (lately >= postsPerHour) throw new ApiError('too_many_requests');

    const { id } = await tx.post.create({ data: { ...data, authorId } });
    await addFiles(tx, id);
    return { saved: await tx.post.findUniqueOrThrow({ where: { id }, select: postFields }), isNew: true };
  });

  return { post: await toPost(saved, authorId), isNew };
}

export const newestFirst = [{ createdAt: 'desc' }, { id: 'desc' }] satisfies Prisma.PostOrderByWithRelationInput[];

// my posts and those of people I follow: they come first in the feed, and all the others are in Explore (R-068)
export const byMeOrFollowed = (viewerId: string): Prisma.PostWhereInput => ({
  author: { OR: [{ id: viewerId }, { followers: { some: { followerId: viewerId } } }] },
});

// Posts of everybody else. Their Reels are only on the page of Reels (012).
export const postsOfOthers = (viewerId: string): Prisma.PostWhereInput => ({ kind: 'photo', NOT: byMeOrFollowed(viewerId) });

// First the posts of people the viewer follows and the viewer's own, then the rest (004-AC24).
export async function readFeed(viewerId: string, after: PlaceOnHome) {
  const mine = byMeOrFollowed(viewerId);
  const readGroup = (where: Prisma.PostWhereInput, from: Place, take: number) =>
    prisma.post.findMany({ where: { AND: [available(viewerId), where, olderThan(from)] }, select: postFields, orderBy: newestFirst, take });

  // one more, to know whether there is a next part
  const wanted = postsInPart + 1;
  const first = after?.group === 'rest' ? [] : await readGroup(mine, after, wanted);
  // the part in which the first group ends is filled up from the second one
  const rest =
    first.length < wanted
      ? await readGroup(postsOfOthers(viewerId), after?.group === 'rest' ? after : undefined, wanted - first.length)
      : [];

  const { shown, next } = toPart([...first, ...rest], postsInPart, ({ id }) => id);
  const group = shown.length > first.length || after?.group === 'rest' ? 'rest' : 'mine';
  return { posts: await Promise.all(shown.map((post) => toPost(post, viewerId))), next: next && `${group}_${next}` };
}

// One part of a grid, of the posts that suit `where`: the small first photo or the cover, and how many photos there are.
export async function readGridPart(viewerId: string, where: Prisma.PostWhereInput, after: Place) {
  const found = await prisma.post.findMany({
    where: { AND: [available(viewerId), olderThan(after), where] },
    select: {
      id: true,
      createdAt: true,
      author: { select: { username: true } },
      photos: { select: { smallKey: true }, orderBy: { position: 'asc' }, take: 1 },
      _count: { select: { photos: true } },
      reelFiles: { where: { kind: 'photo' }, select: { smallKey: true } },
    },
    orderBy: newestFirst,
    take: postsInGrid + 1,
  });

  const { shown, next } = toPart(found, postsInGrid, ({ id }) => id);
  const posts = await Promise.all(
    shown.map(async ({ id, author, photos, _count, reelFiles: [cover] }) => ({
      id,
      author: author.username,
      photo: await fileLink(cover?.smallKey ?? photos[0]!.smallKey),
      photos: cover ? 1 : _count.photos,
      isVideo: cover !== undefined,
    })),
  );
  return { posts, next };
}

// the grid of a profile, where everybody knows the author
export async function readGrid(viewerId: string, username: string, after: Place) {
  const authorId = await findOpenAccount(username, viewerId);
  const { posts, next } = await readGridPart(viewerId, { authorId }, after);
  return { posts: posts.map(({ id, photo, photos, isVideo }) => ({ id, photo, photos, isVideo })), next };
}

export async function readPost(viewerId: string, id: string) {
  const post = isId(id) && (await prisma.post.findFirst({ where: { AND: [available(viewerId), { id }] }, select: postFields }));
  if (!post) throw new ApiError('not_found');
  return toPost(post, viewerId);
}

export async function changeCaption(authorId: string, id: string, caption: string) {
  const post = await readPost(authorId, id);
  if (!post.own) throw new ApiError('forbidden');
  // it could have been deleted in another tab a moment ago
  const { count } = await prisma.post.updateMany({ where: { AND: [available(authorId), { id }] }, data: { caption } });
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
