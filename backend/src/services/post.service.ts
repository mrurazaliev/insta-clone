import type { Prisma } from '../generated/prisma/client.js';
import { lockAccount } from '../lib/lockAccount.js';
import { findOpenAccount, openTo } from '../lib/openTo.js';
import { olderThan, placeOf, toPart } from '../lib/parts.js';
import { takeInTurn } from '../lib/takeInTurn.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { isId } from '../validation/parse.js';
import type { Place } from '../validation/place.js';
import type { NewPost, PlaceOnHome, PostChange } from '../validation/post.schema.js';
import { fileLink } from './file.service.js';

const postsPerHour = 20;
const hour = 60 * 60_000;
const postsInPart = 10;
const postsInGrid = 12;
const videosInPost = 5;

// Which posts a person may see: the only place that decides it.
export const available = (viewerId: string) => ({ deletedAt: null, author: openTo(viewerId) }) satisfies Prisma.PostWhereInput;

export const postFields = {
  id: true,
  authorId: true,
  author: { select: { username: true, avatarKey: true } },
  shape: true,
  caption: true,
  createdAt: true,
  editedAt: true,
  isAi: true,
  photos: { select: { fileKey: true, alt: true, video: { select: { fileKey: true, hasSound: true } } }, orderBy: { position: 'asc' } },
  _count: { select: { likes: true, comments: true, reposts: true } },
  reelFiles: { select: { kind: true, fileKey: true, hasSound: true } },
} satisfies Prisma.PostSelect;

type SavedPost = Prisma.PostGetPayload<{ select: typeof postFields }>;

// The one shape of a post in an answer (005-AC67). The links work for 15 minutes.
export async function toPost({ authorId, author, editedAt, photos, _count, reelFiles, ...post }: SavedPost, viewerId: string) {
  const mine = { where: { postId_accountId: { postId: post.id, accountId: viewerId } } };
  const [like, repost, save] = await Promise.all([
    prisma.postLike.findUnique(mine),
    prisma.repost.findUnique(mine),
    prisma.savedPost.findUnique(mine),
  ]);
  // the cover of a Reel stands where the photos of a post do, so whoever knows nothing about videos shows a picture
  const covers = reelFiles.filter(({ kind }) => kind === 'photo').map(({ fileKey }) => ({ fileKey, video: null }));
  const slides = [...photos, ...covers];
  return {
    ...post,
    author: author.username,
    authorAvatar: author.avatarKey ? await fileLink(author.avatarKey) : null,
    own: authorId === viewerId,
    likes: _count.likes,
    liked: like !== null,
    comments: _count.comments,
    reposts: _count.reposts,
    reposted: repost !== null,
    saved: save !== null,
    isEdited: editedAt !== null,
    // what the author wrote about each photo; a Reel has none
    alts: photos.map(({ alt }) => alt),
    photos: await Promise.all(slides.map(({ fileKey }) => fileLink(fileKey))),
    // in the same order: a slide with a video has its cover among the photos (029)
    videos: await Promise.all(slides.map(({ video }) => toVideo(video))),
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

// What a Story shows of a post: its first slide, a video as its cover (011).
const postInStory = {
  id: true,
  kind: true,
  author: { select: { username: true, isPrivate: true } },
  photos: { select: { fileKey: true, video: { select: { photoId: true } } }, orderBy: { position: 'asc' }, take: 1 },
  // the cover of a Reel
  reelFiles: { where: { kind: 'photo' }, select: { fileKey: true } },
} satisfies Prisma.PostSelect;

const onePostInStory = (viewerId: string, id: string) =>
  ({ where: { AND: [available(viewerId), { id }] }, select: postInStory }) satisfies Prisma.PostFindFirstArgs;

type PostInStory = Prisma.PostGetPayload<{ select: typeof postInStory }>;

async function toCard({ id, kind, author, photos, reelFiles }: PostInStory) {
  return {
    id,
    username: author.username,
    photo: await fileLink((photos[0] ?? reelFiles[0])!.fileKey),
    isVideo: kind === 'video' || Boolean(photos[0]?.video),
  };
}

// `null` stands for a post that is no longer available to this person.
export async function readPostInStory(viewerId: string, id: string | null) {
  const post = id && (await prisma.post.findFirst(onePostInStory(viewerId, id)));
  return post ? toCard(post) : null;
}

// Whoever watches the Story may be a stranger to the author, so a post of a private account is not shared, even by its author.
function checkToShare(post: PostInStory | null) {
  if (!post) throw new ApiError('attachment_gone');
  if (post.author.isPrivate) throw new ApiError('forbidden');
  return post;
}

export const readCardToShare = async (sharerId: string, id: string) =>
  toCard(checkToShare(await prisma.post.findFirst(onePostInStory(sharerId, id))));

export const findPostToShare = async (tx: Prisma.TransactionClient, sharerId: string, id: string) =>
  checkToShare(await tx.post.findFirst(onePostInStory(sharerId, id)));

const toVideo = async (file?: { fileKey: string; hasSound: boolean } | null) =>
  file ? { link: await fileLink(file.fileKey), hasSound: file.hasSound } : null;

export const createPost = (authorId: string, { photos, alts, ...data }: NewPost) =>
  savePost(authorId, data, async (tx, postId) => {
    if ((await tx.postVideo.count({ where: { photoId: { in: photos } } })) > videosInPost) throw new ApiError('bad_request');
    for (const [position, photoId] of photos.entries()) {
      const { count } = await tx.photo.updateMany({
        where: { id: photoId, ownerId: authorId, shape: data.shape, ready: true, postId: null, OR: [{ video: null }, { video: { ready: true } }] },
        data: { postId, position, alt: alts?.[position] },
      });
      if (count === 0) throw new ApiError('photos_missing');
    }
  });

type PostData = Pick<Prisma.PostUncheckedCreateInput, 'requestId' | 'shape' | 'caption' | 'isAi' | 'kind'>;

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

// my posts and those of people I follow; all the others are in Explore, and in the feed between them (R-068)
export const byMeOrFollowed = (viewerId: string): Prisma.PostWhereInput => ({
  author: { OR: [{ id: viewerId }, { followers: { some: { followerId: viewerId } } }] },
});

// Posts of everybody else. Their Reels are only on the page of Reels (012).
export const postsOfOthers = (viewerId: string): Prisma.PostWhereInput => ({ kind: 'photo', NOT: byMeOrFollowed(viewerId) });

// Who reposted a publication last, of those the viewer follows, and how many more of them did.
type RepostedBy = { username: string; others: number };

// a row of the feed: `createdAt` is its place, which for a repost is not the date of the publication
type FeedEntry = { id: string; createdAt: Date; post: SavedPost; repostedBy: RepostedBy | null };

// Publications that people the viewer follows have reposted, each once, by the newest repost (014-AC6).
async function readRepostedEntries(viewerId: string, after: Place, take: number): Promise<FeedEntry[]> {
  const byFollowed = { account: { followers: { some: { followerId: viewerId } } } } satisfies Prisma.RepostWhereInput;
  const last = (date: Prisma.DateTimeFilter) => ({ createdAt: { _max: date } });
  const found = await prisma.repost.groupBy({
    by: 'postId',
    where: { ...byFollowed, post: available(viewerId) },
    having: after && { OR: [last({ lt: after.createdAt }), { ...last({ equals: after.createdAt }), postId: { lt: after.id } }] },
    _max: { createdAt: true },
    _count: true,
    orderBy: [{ _max: { createdAt: 'desc' } }, { postId: 'desc' }],
    take,
  });

  const ids = found.map(({ postId }) => postId);
  const [posts, lastReposts] = await Promise.all([
    prisma.post.findMany({ where: { AND: [available(viewerId), { id: { in: ids } }] }, select: postFields }),
    prisma.repost.findMany({
      where: { ...byFollowed, postId: { in: ids } },
      select: { postId: true, account: { select: { username: true } } },
      orderBy: [{ createdAt: 'desc' }, { accountId: 'desc' }],
      distinct: 'postId',
    }),
  ]);

  return found.flatMap(({ postId, _max, _count }) => {
    const post = posts.find(({ id }) => id === postId);
    const repost = lastReposts.find((one) => one.postId === postId);
    // deleted or taken back a moment ago
    if (!post || !repost) return [];
    return { id: postId, createdAt: _max.createdAt!, post, repostedBy: { username: repost.account.username, others: _count - 1 } };
  });
}

const newerFirst = (a: FeedEntry, b: FeedEntry) => b.createdAt.getTime() - a.createdAt.getTime() || (a.id < b.id ? 1 : -1);

// The posts of people the viewer follows, their reposts and the viewer's own posts in turn with those of strangers (032-AC5, 014-AC5).
export async function readFeed(viewerId: string, after: PlaceOnHome) {
  const reposted: Prisma.PostWhereInput = { reposts: { some: { account: { followers: { some: { followerId: viewerId } } } } } };
  const readPosts = async (where: Prisma.PostWhereInput, from: Place, take: number): Promise<FeedEntry[]> => {
    // a reposted publication stands only in the place of its repost
    const found = await prisma.post.findMany({
      where: { AND: [available(viewerId), where, { NOT: reposted }, olderThan(from)] },
      select: postFields,
      orderBy: newestFirst,
      take,
    });
    return found.map((post) => ({ id: post.id, createdAt: post.createdAt, post, repostedBy: null }));
  };
  const readFollowed = async (from: Place, take: number) =>
    (await Promise.all([readPosts(byMeOrFollowed(viewerId), from, take), readRepostedEntries(viewerId, from, take)]))
      .flat()
      .toSorted(newerFirst)
      .slice(0, take);

  // each queue may have to fill the whole part; one more, to know whether there is a next one
  const [followed, strangers] = await Promise.all([
    readFollowed(after?.mine, postsInPart + 1),
    readPosts(postsOfOthers(viewerId), after?.others, postsInPart + 1),
  ]);
  const { shown, mine, others, turn, more } = takeInTurn(followed, strangers, after?.turn ?? 0, postsInPart);

  const placeIn = (queue: FeedEntry[], count: number, before: Place) => {
    const last = queue[count - 1] ?? before;
    return last ? placeOf(last.createdAt, last.id) : '_';
  };
  const next = more ? [turn, placeIn(followed, mine, after?.mine), placeIn(strangers, others, after?.others)].join('_') : null;
  const posts = await Promise.all(shown.map(async ({ post, repostedBy }) => ({ ...(await toPost(post, viewerId)), repostedBy })));
  return { posts, next };
}

// what a grid shows of a post: the small first photo or the cover, whether it is of a video, and how many photos there are
export const gridFields = {
  id: true,
  createdAt: true,
  author: { select: { username: true } },
  photos: { select: { smallKey: true, alt: true, video: { select: { photoId: true } } }, orderBy: { position: 'asc' }, take: 1 },
  _count: { select: { photos: true } },
  reelFiles: { where: { kind: 'photo' }, select: { smallKey: true } },
} satisfies Prisma.PostSelect;

export async function toGridPost({ id, author, photos, _count, reelFiles: [cover] }: Prisma.PostGetPayload<{ select: typeof gridFields }>) {
  return {
    id,
    author: author.username,
    photo: await fileLink(cover?.smallKey ?? photos[0]!.smallKey),
    alt: cover ? '' : photos[0]!.alt,
    photos: cover ? 1 : _count.photos,
    isVideo: Boolean(cover ?? photos[0]!.video),
  };
}

// One part of a grid, of the posts that suit `where`.
export async function readGridPart(viewerId: string, where: Prisma.PostWhereInput, after: Place) {
  const found = await prisma.post.findMany({
    where: { AND: [available(viewerId), olderThan(after), where] },
    select: gridFields,
    orderBy: newestFirst,
    take: postsInGrid + 1,
  });

  const { shown, next } = toPart(found, postsInGrid, ({ id }) => id);
  return { posts: await Promise.all(shown.map(toGridPost)), next };
}

// the grid of a profile, where everybody knows the author
export async function readGrid(viewerId: string, username: string, after: Place) {
  const authorId = await findOpenAccount(username, viewerId);
  const { posts, next } = await readGridPart(viewerId, { authorId }, after);
  return { posts: posts.map(({ id, photo, alt, photos, isVideo }) => ({ id, photo, alt, photos, isVideo })), next };
}

export async function readPost(viewerId: string, id: string) {
  const post = isId(id) && (await prisma.post.findFirst({ where: { AND: [available(viewerId), { id }] }, select: postFields }));
  if (!post) throw new ApiError('not_found');
  return toPost(post, viewerId);
}

// A new alternative text does not make the post «edited»: those who see the photo would not find the difference.
export async function changePost(authorId: string, id: string, { alts, ...change }: PostChange) {
  const post = await readPost(authorId, id);
  if (!post.own) throw new ApiError('forbidden');
  if (alts && alts.length !== post.alts.length) throw new ApiError('bad_request');
  const { caption = post.caption, isAi = post.isAi } = change;
  const isChanged = caption !== post.caption || isAi !== post.isAi;

  await prisma.$transaction(async (tx) => {
    // it could have been deleted in another tab a moment ago
    const { count } = await tx.post.updateMany({
      where: { AND: [available(authorId), { id }] },
      data: { caption, isAi, ...(isChanged && { editedAt: new Date() }) },
    });
    if (count === 0) throw new ApiError('not_found');
    for (const [position, alt] of (alts ?? []).entries()) await tx.photo.updateMany({ where: { postId: id, position }, data: { alt } });
  });
  return { ...post, caption, isAi, isEdited: post.isEdited || isChanged, alts: alts ?? post.alts };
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
