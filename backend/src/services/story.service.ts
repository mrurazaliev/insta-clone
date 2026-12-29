import type { Prisma, StoryKind } from '../generated/prisma/client.js';
import { lockAccount } from '../lib/lockAccount.js';
import { openTo } from '../lib/openTo.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { username } from '../validation/auth.schema.js';
import { isId } from '../validation/parse.js';
import type { NewStory, PlaceInTray } from '../validation/story.schema.js';
import { avatarLink, deleteFile, fileLink } from './file.service.js';
import { dropStoryFromHighlights } from './highlight.service.js';
import { sendMentions } from './mentionMessage.service.js';
import { findPostToShare, readPostInStory } from './post.service.js';

const storiesPerHour = 20;
const hour = 60 * 60_000;
const storyLifetime = 24 * hour;
const authorsInPart = 20;
// behind a post: the site cannot read the colours of a picture from the storage
const colorOfPost = '#262626';

// Which Stories exist for a person, their author too. Together with `unseen` it is the only place
// that decides who sees what (ADR-0015).
const available = (viewerId: string) =>
  ({ deletedAt: null, createdAt: { gt: new Date(Date.now() - storyLifetime) }, author: openTo(viewerId) }) satisfies Prisma.StoryWhereInput;

// Stories of others that this person has not seen, or had not seen at an earlier moment.
const unseen = (viewerId: string, at?: Date) =>
  ({ authorId: { not: viewerId }, views: { none: { viewerId, createdAt: at && { lte: at } } } }) satisfies Prisma.StoryWhereInput;

const storyFields = (viewerId: string) =>
  ({
    id: true,
    authorId: true,
    color: true,
    createdAt: true,
    postId: true,
    files: { select: { kind: true, fileKey: true, isCover: true } },
    mentions: { select: { account: { select: { username: true } }, x: true, y: true }, orderBy: { accountId: 'asc' } },
    // only the viewer's own like
    views: { where: { viewerId }, select: { likedAt: true } },
    _count: { select: { comments: true, views: true } },
  }) satisfies Prisma.StorySelect;

type SavedStory = Prisma.StoryGetPayload<{ select: ReturnType<typeof storyFields> }>;

async function pictureOf(viewerId: string, files: SavedStory['files'], postId: string | null) {
  const file = files.find(({ isCover }) => !isCover);
  if (file) {
    const cover = files.find(({ isCover }) => isCover);
    return fileLink((cover ?? file).fileKey);
  }
  return (await readPostInStory(viewerId, postId))?.photo ?? null;
}

// The one shape of a Story in an answer (010-AC100). How many have seen it is only for its author.
async function toStory({ authorId, files, mentions, views, _count, postId, ...story }: SavedStory, viewerId: string) {
  const file = files.find(({ isCover }) => !isCover);
  return {
    ...story,
    // a Story without a file shows a post
    kind: file?.kind ?? ('post' as const),
    picture: await pictureOf(viewerId, files, postId),
    mentions: mentions.map(({ account, x, y }) => ({ username: account.username, x, y })),
    liked: views.some(({ likedAt }) => likedAt),
    comments: _count.comments,
    ...(authorId === viewerId && { views: _count.views }),
  };
}

// The Story, its files and mentions are saved together or not at all. The same `requestId` again gives
// the Story that is already there: the site repeats a request when the answer was lost (ADR-0013).
export async function createStory(authorId: string, { requestId, ...content }: NewStory) {
  const { saved, isNew } = await lockAccount(authorId, async (tx) => {
    const earlier = await tx.story.findUnique({ where: { authorId_requestId: { authorId, requestId } }, select: { id: true } });
    if (earlier) {
      const saved = await tx.story.findFirst({ where: { AND: [available(authorId), earlier] }, select: storyFields(authorId) });
      if (!saved) throw new ApiError('not_found');
      return { saved, isNew: false };
    }

    const lately = await tx.story.count({ where: { authorId, createdAt: { gt: new Date(Date.now() - hour) } } });
    if (lately >= storiesPerHour) throw new ApiError('too_many_requests');

    const id = content.file === undefined
      ? await savePostStory(tx, authorId, requestId, content.post)
      : await saveFileStory(tx, authorId, requestId, content);
    return { saved: await tx.story.findUniqueOrThrow({ where: { id }, select: storyFields(authorId) }), isNew: true };
  });

  return { story: await toStory(saved, authorId), isNew };
}

async function savePostStory(tx: Prisma.TransactionClient, authorId: string, requestId: string, post: string) {
  const { id: postId } = await findPostToShare(tx, authorId, post);
  const { id } = await tx.story.create({ data: { authorId, requestId, color: colorOfPost, postId } });
  return id;
}

type FileStory = Omit<Extract<NewStory, { file: string }>, 'requestId'>;

async function saveFileStory(tx: Prisma.TransactionClient, authorId: string, requestId: string, { file, cover, color, mentions }: FileStory) {
  const mentioned = await findMentioned(tx, authorId, mentions);
  const { id } = await tx.story.create({ data: { authorId, requestId, color, mentions: { create: mentioned } } });
  // a video comes with its first frame, a photo without one
  await attachFile(tx, { id: file, ownerId: authorId, kind: cover ? 'video' : 'photo' }, { storyId: id });
  if (cover) await attachFile(tx, { id: cover, ownerId: authorId, kind: 'photo' }, { storyId: id, isCover: true });
  await sendMentions(tx, authorId, id, mentioned.map(({ accountId }) => accountId));
  return id;
}

// Only a file that is saved and waits for a Story can join one.
async function attachFile(
  tx: Prisma.TransactionClient,
  file: { id: string; ownerId: string; kind: StoryKind },
  place: { storyId: string; isCover?: boolean },
) {
  const { count } = await tx.storyFile.updateMany({ where: { ...file, ready: true, storyId: null }, data: place });
  if (count === 0) throw new ApiError('files_missing');
}

// The site offers only names that exist, without the author's own.
async function findMentioned(tx: Prisma.TransactionClient, authorId: string, mentions: FileStory['mentions']) {
  const accounts = await tx.account.findMany({
    where: { username: { in: mentions.map(({ username }) => username) }, id: { not: authorId } },
    select: { id: true, username: true },
  });
  const ids = new Map(accounts.map(({ id, username }) => [username, id]));

  return mentions.map(({ username, x, y }) => {
    const accountId = ids.get(username);
    if (!accountId) throw new ApiError('bad_request');
    return { accountId, x, y };
  });
}

// The authors of unseen Stories, by the newest of them. The next parts are counted as of the moment when the
// first one was read: what was seen or published since then does not move an author to another place.
export async function readTray(viewerId: string, after: PlaceInTray) {
  const readAt = after?.readAt ?? new Date();
  const lastShown = after && (await prisma.account.findUnique({ where: { username: after.author }, select: { id: true } }));
  if (lastShown === null) throw new ApiError('bad_request');
  const found = await prisma.story.groupBy({
    by: 'authorId',
    where: {
      AND: [
        available(viewerId),
        unseen(viewerId, readAt),
        { createdAt: { lte: readAt } },
        {
          author: {
            // only the people one follows; by name the Stories are open to everybody whom the account is open to (R-032)
            followers: { some: { followerId: viewerId } },
            // something must still be left to show
            stories: { some: { AND: [available(viewerId), unseen(viewerId)] } },
          },
        },
      ],
    },
    _max: { createdAt: true },
    having: after && lastShown && {
      OR: [
        { createdAt: { _max: { lt: after.createdAt } } },
        { createdAt: { _max: { equals: after.createdAt } }, authorId: { lt: lastShown.id } },
      ],
    },
    orderBy: [{ _max: { createdAt: 'desc' } }, { authorId: 'desc' }],
    // one more shows whether there is a next part
    take: authorsInPart + 1,
  });

  const shown = found.slice(0, authorsInPart);
  const last = shown.at(-1);
  const [own, viewer, accounts] = await Promise.all([
    prisma.story.findFirst({ where: { AND: [available(viewerId), { authorId: viewerId }] }, select: { id: true } }),
    prisma.account.findUniqueOrThrow({ where: { id: viewerId }, select: { avatarKey: true } }),
    prisma.account.findMany({ where: { id: { in: shown.map(({ authorId }) => authorId) } }, select: { id: true, username: true, avatarKey: true } }),
  ]);
  const authors = new Map(accounts.map(({ id, ...author }) => [id, author]));
  const toAuthor = async (id: string) => {
    const { username, avatarKey } = authors.get(id)!;
    return { username, avatar: await avatarLink(avatarKey) };
  };

  return {
    own: own !== null,
    ownAvatar: await avatarLink(viewer.avatarKey),
    authors: await Promise.all(shown.map(({ authorId }) => toAuthor(authorId))),
    next:
      last && found.length > authorsInPart
        ? `${readAt.toISOString()}_${last._max.createdAt!.toISOString()}_${authors.get(last.authorId)!.username}`
        : null,
  };
}

export async function hasStories(viewerId: string, authorId: string) {
  const toWatch = authorId === viewerId ? { authorId } : { AND: [{ authorId }, unseen(viewerId)] };
  return (await prisma.story.findFirst({ where: { AND: [available(viewerId), toWatch] }, select: { id: true } })) !== null;
}

// The author gets all of their active Stories, everybody else those they have not seen.
export async function readStories(viewerId: string, author: string) {
  const name = username.safeParse(author);
  const account = name.success && (await prisma.account.findUnique({ where: { username: name.data }, select: { id: true, username: true, avatarKey: true } }));
  if (!account) throw new ApiError('not_found');

  const own = account.id === viewerId;
  const stories = await prisma.story.findMany({
    where: { AND: [available(viewerId), { authorId: account.id }, own ? {} : unseen(viewerId)] },
    select: storyFields(viewerId),
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
  // the same answer as for a name that nobody has (010-AC58)
  if (stories.length === 0) throw new ApiError('not_found');

  return {
    author: account.username,
    authorAvatar: await avatarLink(account.avatarKey),
    own,
    stories: await Promise.all(stories.map((story) => toStory(story, viewerId))),
  };
}

// A Story that can still be liked and discussed, whether the person has seen it or not (010-AC68).
export const oneStory = (viewerId: string, id: string) =>
  ({ where: { AND: [available(viewerId), { id }] }, select: { id: true, authorId: true } }) satisfies Prisma.StoryFindFirstArgs;

export async function findStory(viewerId: string, id: string) {
  const story = isId(id) && (await prisma.story.findFirst(oneStory(viewerId, id)));
  if (!story) throw new ApiError('not_found');
  return story;
}

// What a person adds to a Story. Deleting the Story waits for it, or it finds the Story gone:
// nothing can be left behind a deleted one (010-AC92).
export function onStory<T>(
  personId: string,
  id: string,
  work: (tx: Prisma.TransactionClient, story: { id: string; authorId: string }) => Promise<T>,
) {
  if (!isId(id)) throw new ApiError('not_found');

  return lockAccount(personId, async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "Story" WHERE id = ${id} FOR SHARE`;
    const story = await tx.story.findFirst(oneStory(personId, id));
    if (!story) throw new ApiError('not_found');
    return work(tx, story);
  });
}

// Links to the files of one Story for 15 minutes. A Story that was seen gets no new ones (ADR-0015).
export async function readLinks(viewerId: string, id: string) {
  const story =
    isId(id) &&
    (await prisma.story.findFirst({
      where: { AND: [available(viewerId), { id }, { OR: [{ authorId: viewerId }, unseen(viewerId)] }] },
      select: contentFields,
    }));
  if (!story) throw new ApiError('not_found');
  return toLinks(viewerId, story);
}

const contentFields = { postId: true, files: { select: { fileKey: true, isCover: true } } } satisfies Prisma.StorySelect;

// A post is looked for anew every time: it may be deleted or closed since then (011-AC8).
async function toLinks(viewerId: string, { postId, files }: Prisma.StoryGetPayload<{ select: typeof contentFields }>) {
  const file = files.find(({ isCover }) => !isCover);
  if (!file) return { post: await readPostInStory(viewerId, postId) };
  const cover = files.find(({ isCover }) => isCover);
  return { file: await fileLink(file.fileKey), cover: cover ? await fileLink(cover.fileKey) : null };
}

// From a chat its author and everybody mentioned open a Story as often as they like, the others while it is unseen (009-AC60, AC67).
export const openFromChat = (viewerId: string, id: string): Prisma.StoryWhereInput => ({
  AND: [
    { id, deletedAt: null, author: openTo(viewerId) },
    {
      OR: [
        { AND: [available(viewerId), { OR: [{ authorId: viewerId }, { mentions: { some: { accountId: viewerId } } }, unseen(viewerId)] }] },
        { highlights: { some: {} } },
      ],
    },
  ],
});

// A Story the author still keeps: active, in Highlights, or expired in the archive.
export const keptStory = (viewerId: string, id: string) =>
  ({
    where: {
      AND: [
        { id, deletedAt: null, author: openTo(viewerId) },
        { OR: [available(viewerId), { highlights: { some: {} } }, { authorId: viewerId }] },
      ],
    },
    select: { id: true, authorId: true },
  }) satisfies Prisma.StoryFindFirstArgs;

export async function findKeptStory(viewerId: string, id: string) {
  const story = isId(id) && (await prisma.story.findFirst(keptStory(viewerId, id)));
  if (!story) throw new ApiError('not_found');
  return story;
}

// One Story together with its links: `readLinks` gives none for a seen one (D9).
export async function readStoryForChat(viewerId: string, id: string) {
  const [story, more] = await Promise.all([
    prisma.story.findFirst({ where: openFromChat(viewerId, id), select: storyFields(viewerId) }),
    prisma.story.findUnique({
      where: { id },
      select: { author: { select: { username: true, avatarKey: true } }, ...contentFields },
    }),
  ]);
  if (!story || !more) throw new ApiError('not_found');

  return {
    author: more.author.username,
    authorAvatar: await avatarLink(more.author.avatarKey),
    own: story.authorId === viewerId,
    story: await toStory(story, viewerId),
    links: await toLinks(viewerId, more),
  };
}

// Everything is erased for good, for a Story that has ended too. Only a row without content stays: it counts for
// the limit, and a repeated sending finds it and does not publish the Story again. Who liked it or commented on it,
// and when, stays for the notifications of its author (044).
export async function eraseStory(authorId: string, id: string) {
  const own = isId(id) && (await prisma.story.findFirst({ where: { id, authorId }, select: { files: { select: { fileKey: true } } } }));
  if (!own) {
    // a Story that this person cannot see is «not found»
    await findStory(authorId, id);
    throw new ApiError('forbidden');
  }

  await prisma.$transaction([
    // goes first: it waits for those who are adding something, and nobody can add anything after it (see onStory)
    prisma.story.updateMany({ where: { id, deletedAt: null }, data: { deletedAt: new Date(), color: null, postId: null } }),
    prisma.storyMention.deleteMany({ where: { storyId: id } }),
    prisma.storyView.deleteMany({ where: { storyId: id, likedAt: null } }),
    prisma.storyComment.deleteMany({ where: { storyId: id, authorId } }),
    prisma.storyComment.updateMany({ where: { storyId: id }, data: { text: '' } }),
    prisma.storyFile.updateMany({ where: { storyId: id }, data: { storyId: null, ready: false } }),
  ]);

  await dropStoryFromHighlights(id);

  // nobody waits for the storage: files that it did not delete now are taken by the hourly cleaning
  for (const { fileKey } of own.files) deleteFile(fileKey).catch(() => {});
}
