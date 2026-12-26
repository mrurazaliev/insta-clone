import { Prisma } from '../generated/prisma/client.js';
import { lockAccount } from '../lib/lockAccount.js';
import { newerThan, olderThan, toPart } from '../lib/parts.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { isId } from '../validation/parse.js';
import type { Place } from '../validation/place.js';
import type { NewPostComment } from '../validation/story.schema.js';
import { fileLink } from './file.service.js';
import { findPost } from './postLike.service.js';

const commentsInPart = 20;

const commentFields = (viewerId: string) => ({
  id: true,
  authorId: true,
  author: { select: { username: true, avatarKey: true } },
  text: true,
  createdAt: true,
  parentId: true,
  _count: { select: { likes: true, answers: true } },
  likes: { where: { accountId: viewerId }, select: { accountId: true } },
}) satisfies Prisma.PostCommentSelect;

type SavedComment = Prisma.PostCommentGetPayload<{ select: ReturnType<typeof commentFields> }>;

// The one shape of a comment in an answer. It can be deleted by its author and by the author of the post (R-021).
const toComment = async ({ authorId, author, _count, likes, ...comment }: SavedComment, viewerId: string, postAuthorId: string) => ({
  ...comment,
  author: author.username,
  authorAvatar: author.avatarKey ? await fileLink(author.avatarKey) : null,
  likes: _count.likes,
  liked: likes.length > 0,
  answers: _count.answers,
  mayDelete: viewerId === authorId || viewerId === postAuthorId,
});

// A comment of this post. Why there is none is not said.
export async function findComment(viewerId: string, postId: string, id: string) {
  await findPost(viewerId, postId);
  const comment = isId(id) && (await prisma.postComment.findFirst({ where: { id, postId }, select: { id: true, parentId: true } }));
  if (!comment) throw new ApiError('comment_not_found');
  return comment;
}

// Comments from the newest to the oldest, without their answers, and how many there are in all, with the answers.
export async function readComments(viewerId: string, postId: string, after: Place) {
  const post = await findPost(viewerId, postId);

  const [count, found] = await Promise.all([
    prisma.postComment.count({ where: { postId } }),
    prisma.postComment.findMany({
      where: { AND: [{ postId, parentId: null }, olderThan(after)] },
      select: commentFields(viewerId),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: commentsInPart + 1,
    }),
  ]);

  const { shown, next } = toPart(found, commentsInPart, ({ id }) => id);
  return { count, comments: await Promise.all(shown.map((comment) => toComment(comment, viewerId, post.authorId))), next };
}

// The answers to a comment from the oldest to the newest.
export async function readAnswers(viewerId: string, postId: string, id: string, after: Place) {
  const post = await findPost(viewerId, postId);
  const { id: parentId } = await findComment(viewerId, postId, id);

  const found = await prisma.postComment.findMany({
    where: { AND: [{ parentId }, newerThan(after)] },
    select: commentFields(viewerId),
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take: commentsInPart + 1,
  });

  const { shown, next } = toPart(found, commentsInPart, (answer) => answer.id);
  return { comments: await Promise.all(shown.map((answer) => toComment(answer, viewerId, post.authorId))), next };
}

// The same `requestId` again gives the comment that is already there: the site repeats a request
// when the answer was lost (ADR-0013).
export async function createComment(authorId: string, postId: string, { requestId, text, answerTo }: NewPostComment) {
  const post = await findPost(authorId, postId);
  const answered = answerTo === undefined ? null : await findComment(authorId, postId, answerTo);
  // one level: an answer to an answer stands under the same comment
  const parentId = answered && (answered.parentId ?? answered.id);

  const saving = lockAccount(authorId, async (tx) => {
    const earlier = await tx.postComment.findUnique({
      where: { authorId_requestId: { authorId, requestId } },
      select: { ...commentFields(authorId), postId: true },
    });
    if (earlier) {
      const { postId: earlierPostId, ...saved } = earlier;
      if (earlierPostId !== post.id) throw new ApiError('bad_request');
      return { saved, isNew: false };
    }
    const data = { postId: post.id, authorId, requestId, text, parentId };
    return { saved: await tx.postComment.create({ data, select: commentFields(authorId) }), isNew: true };
  });
  const { saved, isNew } = await saving.catch((err: unknown) => {
    // the comment was deleted after it had been found
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') throw new ApiError('comment_not_found');
    throw err;
  });
  return { comment: await toComment(saved, authorId, post.authorId), isNew };
}

export async function deleteComment(personId: string, postId: string, id: string) {
  const post = await findPost(personId, postId);
  const comment = isId(id) && (await prisma.postComment.findFirst({ where: { id, postId }, select: { authorId: true } }));
  // it was deleted in another tab, which is what the person wants
  if (!comment) return;
  if (personId !== comment.authorId && personId !== post.authorId) throw new ApiError('forbidden');

  // the database deletes its answers and likes with it
  await prisma.postComment.deleteMany({ where: { id } });
}
