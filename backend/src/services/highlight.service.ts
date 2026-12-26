import type { Prisma } from '../generated/prisma/client.js';
import { lockAccount } from '../lib/lockAccount.js';
import { findOpenAccount } from '../lib/openTo.js';
import { olderThan, toPart } from '../lib/parts.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { isId } from '../validation/parse.js';
import type { Place } from '../validation/place.js';
import type { NewHighlight } from '../validation/highlight.schema.js';
import { fileLink } from './file.service.js';
import { readPostInStory } from './post.service.js';

const foldersMax = 100;
const storiesMax = 100;
const foldersPerHour = 20;
const hour = 60 * 60_000;
const inPart = 20;

const ownStory = (ownerId: string) => ({ authorId: ownerId, deletedAt: null }) satisfies Prisma.StoryWhereInput;

const storyFields = {
  id: true,
  color: true,
  createdAt: true,
  postId: true,
  files: { select: { kind: true, fileKey: true, isCover: true } },
  _count: { select: { comments: true, views: true } },
} satisfies Prisma.StorySelect;

const firstStory = {
  take: 1,
  orderBy: [{ addedAt: 'asc' as const }, { storyId: 'asc' as const }],
  select: { storyId: true, story: { select: { files: { select: { fileKey: true, isCover: true } } } } },
};

async function coverOf(first?: { storyId: string; story: { files: { fileKey: string; isCover: boolean }[] } }) {
  if (!first) return null;
  const file = first.story.files.find(({ isCover }) => !isCover);
  if (!file) return { story: first.storyId, picture: null };
  const cover = first.story.files.find(({ isCover }) => isCover);
  return { story: first.storyId, picture: await fileLink((cover ?? file).fileKey) };
}

async function pictureOfStory(viewerId: string, files: Prisma.StoryGetPayload<{ select: typeof storyFields }>['files'], postId: string | null) {
  const file = files.find(({ isCover }) => !isCover);
  if (file) {
    const cover = files.find(({ isCover }) => isCover);
    return fileLink((cover ?? file).fileKey);
  }
  return (await readPostInStory(viewerId, postId))?.photo ?? null;
}

async function toStory(row: Prisma.StoryGetPayload<{ select: typeof storyFields }>, viewerId: string) {
  const file = row.files.find(({ isCover }) => !isCover);
  // a Story without a file shows a post
  return {
    id: row.id,
    color: row.color,
    createdAt: row.createdAt,
    kind: file?.kind ?? 'post',
    picture: await pictureOfStory(viewerId, row.files, row.postId),
    comments: row._count.comments,
    views: row._count.views,
  };
}

async function readFolder(id: string, viewerId: string, after?: Place) {
  const folder = await prisma.highlight.findUnique({
    where: { id },
    select: {
      id: true,
      ownerId: true,
      owner: { select: { username: true } },
      name: true,
      createdAt: true,
      stories: firstStory,
    },
  });
  if (!folder) throw new ApiError('not_found');

  const links = await prisma.highlightStory.findMany({
    where: { highlightId: id, ...(after && { OR: [{ addedAt: { gt: after.createdAt } }, { addedAt: after.createdAt, storyId: { gt: after.id } }] }) },
    select: { addedAt: true, story: { select: storyFields } },
    orderBy: [{ addedAt: 'asc' }, { storyId: 'asc' }],
    take: inPart + 1,
  });
  const shown = links.slice(0, inPart);
  const last = shown.at(-1);

  return {
    id: folder.id,
    ownerId: folder.ownerId,
    author: folder.owner.username,
    name: folder.name,
    createdAt: folder.createdAt,
    cover: await coverOf(folder.stories[0]),
    stories: await Promise.all(shown.map(({ story }) => toStory(story, viewerId))),
    next: last && links.length > inPart ? `${last.addedAt.toISOString()}_${last.story.id}` : null,
  };
}

async function ownFolder(ownerId: string, id: string) {
  if (!isId(id)) throw new ApiError('not_found');
  const folder = await prisma.highlight.findUnique({ where: { id }, select: { ownerId: true } });
  if (!folder) throw new ApiError('not_found');
  if (folder.ownerId !== ownerId) throw new ApiError('forbidden');
  return folder;
}

async function takeStories(tx: Prisma.TransactionClient, ownerId: string, ids: string[]) {
  const found = await tx.story.findMany({ where: { AND: [ownStory(ownerId), { id: { in: ids } }] }, select: { id: true } });
  if (found.length !== ids.length) throw new ApiError('bad_request');
}

export async function createHighlight(ownerId: string, { name, stories }: NewHighlight) {
  const { id } = await lockAccount(ownerId, async (tx) => {
    const [all, lately] = await Promise.all([
      tx.highlight.count({ where: { ownerId } }),
      tx.highlight.count({ where: { ownerId, createdAt: { gt: new Date(Date.now() - hour) } } }),
    ]);
    if (all >= foldersMax) throw new ApiError('bad_request');
    if (lately >= foldersPerHour) throw new ApiError('too_many_requests');
    await takeStories(tx, ownerId, stories);
    const folder = await tx.highlight.create({ data: { ownerId, name } });
    const start = Date.now();
    await tx.highlightStory.createMany({
      data: stories.map((storyId, n) => ({ highlightId: folder.id, storyId, addedAt: new Date(start + n) })),
    });
    return folder;
  });
  return readFolder(id, ownerId);
}

export async function listHighlights(viewerId: string, author: string, after: Place) {
  let ownerId: string;
  try {
    ownerId = await findOpenAccount(author, viewerId);
  } catch (err) {
    if (err instanceof ApiError && err.code === 'forbidden') throw new ApiError('not_found');
    throw err;
  }

  const found = await prisma.highlight.findMany({
    where: { AND: [{ ownerId }, olderThan(after)] },
    select: { id: true, name: true, createdAt: true, stories: firstStory },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: inPart + 1,
  });
  const { shown, next } = toPart(found, inPart, ({ id }) => id);
  return {
    highlights: await Promise.all(shown.map(async ({ id, name, stories }) => ({ id, name, cover: await coverOf(stories[0]) }))),
    next,
  };
}

async function openFolder(viewerId: string, id: string) {
  if (!isId(id)) throw new ApiError('not_found');
  const folder = await prisma.highlight.findUnique({
    where: { id },
    select: { owner: { select: { username: true } } },
  });
  if (!folder) throw new ApiError('not_found');
  try {
    await findOpenAccount(folder.owner.username, viewerId);
  } catch (err) {
    if (err instanceof ApiError && (err.code === 'forbidden' || err.code === 'not_found')) throw new ApiError('not_found');
    throw err;
  }
}

export async function readHighlight(viewerId: string, id: string, after: Place) {
  await openFolder(viewerId, id);
  const folder = await readFolder(id, viewerId, after);
  return {
    id: folder.id,
    name: folder.name,
    createdAt: folder.createdAt,
    cover: folder.cover,
    stories: folder.stories,
    next: folder.next,
    author: folder.author,
    own: folder.ownerId === viewerId,
  };
}

export async function readHighlightStory(viewerId: string, id: string, storyId: string) {
  await openFolder(viewerId, id);
  const link = isId(storyId) && (await prisma.highlightStory.findUnique({ where: { highlightId_storyId: { highlightId: id, storyId } } }));
  if (!link) throw new ApiError('not_found');
  const story = await prisma.story.findFirst({
    where: { id: storyId, deletedAt: null },
    select: { ...storyFields, files: { select: { kind: true, fileKey: true, isCover: true } } },
  });
  if (!story) throw new ApiError('not_found');
  const file = story.files.find(({ isCover }) => !isCover);
  const cover = story.files.find(({ isCover }) => isCover);
  return {
    story: await toStory(story, viewerId),
    links: file
      ? { file: await fileLink(file.fileKey), cover: cover ? await fileLink(cover.fileKey) : null }
      : { post: await readPostInStory(viewerId, story.postId) },
  };
}

export async function renameHighlight(ownerId: string, id: string, name: string) {
  await ownFolder(ownerId, id);
  await prisma.highlight.update({ where: { id }, data: { name } });
  return readFolder(id, ownerId);
}

export async function addHighlightStory(ownerId: string, id: string, storyId: string) {
  await ownFolder(ownerId, id);
  await lockAccount(ownerId, async (tx) => {
    await takeStories(tx, ownerId, [storyId]);
    const count = await tx.highlightStory.count({ where: { highlightId: id } });
    const already = await tx.highlightStory.findUnique({ where: { highlightId_storyId: { highlightId: id, storyId } } });
    if (already) return;
    if (count >= storiesMax) throw new ApiError('bad_request');
    await tx.highlightStory.create({ data: { highlightId: id, storyId } });
  });
  return readFolder(id, ownerId);
}

export async function removeHighlightStory(ownerId: string, id: string, storyId: string) {
  await ownFolder(ownerId, id);
  await prisma.highlightStory.deleteMany({ where: { highlightId: id, storyId } });
  if ((await prisma.highlightStory.count({ where: { highlightId: id } })) === 0) await prisma.highlight.delete({ where: { id } });
}

export async function deleteHighlight(ownerId: string, id: string) {
  await ownFolder(ownerId, id);
  await prisma.highlight.delete({ where: { id } });
}

// A deleted Story leaves every folder; a folder without Stories goes too.
export async function dropStoryFromHighlights(storyId: string) {
  const folders = await prisma.highlightStory.findMany({ where: { storyId }, select: { highlightId: true } });
  await prisma.highlightStory.deleteMany({ where: { storyId } });
  for (const { highlightId } of folders) {
    if ((await prisma.highlightStory.count({ where: { highlightId } })) === 0) await prisma.highlight.deleteMany({ where: { id: highlightId } });
  }
}
