import type { Prisma } from '../generated/prisma/client.js';
import { lockAccount } from '../lib/lockAccount.js';
import { ApiError } from '../middlewares/errors.js';
import type { NewStory } from '../validation/story.schema.js';

const storiesPerHour = 20;
const hour = 60 * 60_000;
const storyLifetime = 24 * hour;

// Which Stories exist for a person, their author too. Together with `unseen` it is the only place
// that decides who sees what (ADR-0015): 004 and 008 will add their rules here.
const available = () =>
  ({ deletedAt: null, createdAt: { gt: new Date(Date.now() - storyLifetime) } }) satisfies Prisma.StoryWhereInput;

const storyFields = (viewerId: string) =>
  ({
    id: true,
    authorId: true,
    color: true,
    createdAt: true,
    files: { where: { isCover: false }, select: { kind: true } },
    mentions: { select: { account: { select: { username: true } }, x: true, y: true }, orderBy: { accountId: 'asc' } },
    // only the viewer's own like
    views: { where: { viewerId }, select: { likedAt: true } },
    _count: { select: { comments: true, views: true } },
  }) satisfies Prisma.StorySelect;

type SavedStory = Prisma.StoryGetPayload<{ select: ReturnType<typeof storyFields> }>;

// The one shape of a Story in an answer (010-AC100). How many have seen it is only for its author.
function toStory({ authorId, files, mentions, views, _count, ...story }: SavedStory, viewerId: string) {
  return {
    ...story,
    kind: files[0]!.kind,
    mentions: mentions.map(({ account, x, y }) => ({ username: account.username, x, y })),
    liked: views.some(({ likedAt }) => likedAt),
    comments: _count.comments,
    ...(authorId === viewerId && { views: _count.views }),
  };
}

// The Story, its file and mentions are saved together or not at all. The same `requestId` again gives
// the Story that is already there: the site repeats a request when the answer was lost (ADR-0013).
export async function createStory(authorId: string, { requestId, file, color, mentions }: NewStory) {
  const { saved, isNew } = await lockAccount(authorId, async (tx) => {
    const earlier = await tx.story.findUnique({ where: { authorId_requestId: { authorId, requestId } }, select: { id: true } });
    if (earlier) {
      const saved = await tx.story.findFirst({ where: { AND: [available(), earlier] }, select: storyFields(authorId) });
      if (!saved) throw new ApiError('not_found');
      return { saved, isNew: false };
    }

    const lately = await tx.story.count({ where: { authorId, createdAt: { gt: new Date(Date.now() - hour) } } });
    if (lately >= storiesPerHour) throw new ApiError('too_many_requests');

    const { id } = await tx.story.create({
      data: { authorId, requestId, color, mentions: { create: await findMentioned(tx, authorId, mentions) } },
    });
    const { count } = await tx.storyFile.updateMany({
      where: { id: file, ownerId: authorId, kind: 'photo', ready: true, storyId: null },
      data: { storyId: id },
    });
    if (count === 0) throw new ApiError('files_missing');

    return { saved: await tx.story.findUniqueOrThrow({ where: { id }, select: storyFields(authorId) }), isNew: true };
  });

  return { story: toStory(saved, authorId), isNew };
}

// The site offers only names that exist, without the author's own.
async function findMentioned(tx: Prisma.TransactionClient, authorId: string, mentions: NewStory['mentions']) {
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
