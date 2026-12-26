import type { Prisma } from '../generated/prisma/client.js';
import { olderThan, toPart } from '../lib/parts.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { isId } from '../validation/parse.js';
import type { Place } from '../validation/place.js';
import type { NewComment } from '../validation/story.schema.js';
import { avatarLink } from './file.service.js';
import { findKeptStory, findStory, onStory } from './story.service.js';

const commentsInPart = 20;

const commentFields = {
  id: true,
  authorId: true,
  author: { select: { username: true, avatarKey: true } },
  text: true,
  createdAt: true,
} satisfies Prisma.StoryCommentSelect;

type SavedComment = Prisma.StoryCommentGetPayload<{ select: typeof commentFields }>;

// The one shape of a comment in an answer. It can be deleted by its author and by the author of the Story (R-021).
const toComment = async ({ authorId, author, ...comment }: SavedComment, viewerId: string, storyAuthorId: string) => ({
  ...comment,
  author: author.username,
  authorAvatar: await avatarLink(author.avatarKey),
  mayDelete: viewerId === authorId || viewerId === storyAuthorId,
});

// Comments from the newest to the oldest, and how many there are in all.
export async function readComments(viewerId: string, storyId: string, after: Place) {
  const story = await findKeptStory(viewerId, storyId);

  const [count, found] = await Promise.all([
    prisma.storyComment.count({ where: { storyId } }),
    prisma.storyComment.findMany({
      where: { AND: [{ storyId }, olderThan(after)] },
      select: commentFields,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: commentsInPart + 1,
    }),
  ]);

  const { shown, next } = toPart(found, commentsInPart, ({ id }) => id);
  return { count, comments: await Promise.all(shown.map((comment) => toComment(comment, viewerId, story.authorId))), next };
}

// The same `requestId` again gives the comment that is already there: the site repeats a request
// when the answer was lost (ADR-0013).
export function createComment(authorId: string, id: string, { requestId, text }: NewComment) {
  return onStory(authorId, id, async (tx, story) => {
    const earlier = await tx.storyComment.findUnique({
      where: { authorId_requestId: { authorId, requestId } },
      select: { ...commentFields, storyId: true },
    });
    if (earlier) {
      const { storyId, ...saved } = earlier;
      if (storyId !== story.id) throw new ApiError('bad_request');
      return { comment: await toComment(saved, authorId, story.authorId), isNew: false };
    }

    const saved = await tx.storyComment.create({ data: { storyId: story.id, authorId, requestId, text }, select: commentFields });
    return { comment: await toComment(saved, authorId, story.authorId), isNew: true };
  });
}

export async function deleteComment(personId: string, storyId: string, id: string) {
  const story = await findStory(personId, storyId);
  const comment = isId(id) && (await prisma.storyComment.findFirst({ where: { id, storyId }, select: { authorId: true } }));
  // it was deleted in another tab, which is what the person wants
  if (!comment) return;
  if (personId !== comment.authorId && personId !== story.authorId) throw new ApiError('forbidden');

  await prisma.storyComment.deleteMany({ where: { id } });
}
