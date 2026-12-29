import type { Prisma } from '../generated/prisma/client.js';
import { olderThan, toPart } from '../lib/parts.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { isId } from '../validation/parse.js';
import type { Place } from '../validation/place.js';
import { deleteFile, fileLink } from './file.service.js';
import { postFields, toPost } from './post.service.js';
import { eraseStory } from './story.service.js';

const storyLifetime = 24 * 60 * 60_000;
const inPart = 12;

const expired = (ownerId: string) =>
  ({
    authorId: ownerId,
    deletedAt: null,
    createdAt: { lte: new Date(Date.now() - storyLifetime) },
    // a Story without a file shows a post; the archive keeps photo and video Stories (016-AC31)
    files: { some: { isCover: false } },
  }) satisfies Prisma.StoryWhereInput;

const hidden = (ownerId: string, kind: 'photo' | 'video') =>
  ({ authorId: ownerId, kind, deletedAt: { not: null } }) satisfies Prisma.PostWhereInput;

const storyPicture = {
  id: true,
  color: true,
  createdAt: true,
  files: { select: { kind: true, fileKey: true, isCover: true } },
} satisfies Prisma.StorySelect;

async function toArchiveStory({ files, ...story }: Prisma.StoryGetPayload<{ select: typeof storyPicture }>) {
  const file = files.find(({ isCover }) => !isCover);
  if (!file) throw new ApiError('not_found');
  const cover = files.find(({ isCover }) => isCover);
  return { ...story, kind: file.kind, picture: await fileLink((cover ?? file).fileKey) };
}

async function toArchivePost({
  photos,
  reelFiles,
  _count,
  ...post
}: {
  id: string;
  createdAt: Date;
  photos: { smallKey: string }[];
  reelFiles: { smallKey: string | null }[];
  _count: { photos: number };
}) {
  const picture = reelFiles[0]?.smallKey ?? photos[0]!.smallKey;
  return { id: post.id, createdAt: post.createdAt, picture: await fileLink(picture), photos: reelFiles[0] ? 1 : _count.photos };
}

export async function readArchiveStories(ownerId: string, after: Place) {
  const found = await prisma.story.findMany({
    where: { AND: [expired(ownerId), olderThan(after)] },
    select: storyPicture,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: inPart + 1,
  });
  const { shown, next } = toPart(found, inPart, ({ id }) => id);
  return { stories: await Promise.all(shown.map(toArchiveStory)), next };
}

export async function readArchivePosts(ownerId: string, after: Place) {
  return readHidden(ownerId, 'photo', after, 'posts');
}

export async function readArchiveReels(ownerId: string, after: Place) {
  return readHidden(ownerId, 'video', after, 'reels');
}

async function readHidden(ownerId: string, kind: 'photo' | 'video', after: Place, key: 'posts' | 'reels') {
  const found = await prisma.post.findMany({
    where: { AND: [hidden(ownerId, kind), olderThan(after)] },
    select: {
      id: true,
      createdAt: true,
      photos: { select: { smallKey: true }, orderBy: { position: 'asc' }, take: 1 },
      reelFiles: { where: { kind: 'photo' }, select: { smallKey: true } },
      _count: { select: { photos: true } },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: inPart + 1,
  });
  const { shown, next } = toPart(found, inPart, ({ id }) => id);
  return { [key]: await Promise.all(shown.map(toArchivePost)), next };
}

export async function readArchiveStory(ownerId: string, id: string) {
  const story =
    isId(id) &&
    (await prisma.story.findFirst({
      where: { AND: [expired(ownerId), { id }] },
      select: {
        ...storyPicture,
        mentions: { select: { account: { select: { username: true } }, x: true, y: true }, orderBy: { accountId: 'asc' } },
        _count: { select: { comments: true, views: true } },
      },
    }));
  if (!story) throw new ApiError('not_found');

  const file = story.files.find(({ isCover }) => !isCover);
  if (!file) throw new ApiError('not_found');
  const cover = story.files.find(({ isCover }) => isCover);
  return {
    id: story.id,
    color: story.color,
    createdAt: story.createdAt,
    kind: file.kind,
    mentions: story.mentions.map(({ account, x, y }) => ({ username: account.username, x, y })),
    comments: story._count.comments,
    views: story._count.views,
    links: { file: await fileLink(file.fileKey), cover: cover ? await fileLink(cover.fileKey) : null },
  };
}

export async function readArchivePost(ownerId: string, id: string, kind: 'photo' | 'video') {
  const post = isId(id) && (await prisma.post.findFirst({ where: { AND: [hidden(ownerId, kind), { id }] }, select: postFields }));
  if (!post) throw new ApiError('not_found');
  return toPost(post, ownerId);
}

export async function restorePublication(ownerId: string, id: string, kind: 'photo' | 'video') {
  const own = isId(id) && (await prisma.post.findFirst({ where: { id, authorId: ownerId, kind, deletedAt: { not: null } }, select: { id: true } }));
  if (!own) throw new ApiError('not_found');
  await prisma.post.updateMany({ where: { id, deletedAt: { not: null } }, data: { deletedAt: null } });
}

export async function erasePublication(ownerId: string, id: string, kind: 'photo' | 'video') {
  const own =
    isId(id) &&
    (await prisma.post.findFirst({
      where: { id, authorId: ownerId, kind, deletedAt: { not: null } },
      select: {
        photos: { select: { fileKey: true, smallKey: true, video: { select: { fileKey: true } } } },
        reelFiles: { select: { fileKey: true, smallKey: true } },
      },
    }));
  if (!own) throw new ApiError('not_found');

  await prisma.$transaction([
    // the rows stay for the hourly cleaning: it takes the files that the storage does not delete now
    prisma.photo.updateMany({ where: { postId: id }, data: { postId: null, position: null, ready: false } }),
    prisma.reelFile.updateMany({ where: { postId: id }, data: { postId: null, ready: false } }),
    prisma.post.delete({ where: { id } }),
  ]);

  for (const photo of own.photos) {
    deleteFile(photo.fileKey).catch(() => {});
    deleteFile(photo.smallKey).catch(() => {});
    if (photo.video) deleteFile(photo.video.fileKey).catch(() => {});
  }
  for (const { fileKey, smallKey } of own.reelFiles) {
    deleteFile(fileKey).catch(() => {});
    if (smallKey) deleteFile(smallKey).catch(() => {});
  }
}

export async function eraseArchivedStory(ownerId: string, id: string) {
  const own = isId(id) && (await prisma.story.findFirst({ where: { AND: [expired(ownerId), { id }] }, select: { id: true } }));
  if (!own) throw new ApiError('not_found');
  await eraseStory(ownerId, id);
}
