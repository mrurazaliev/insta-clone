import { prisma } from '../prisma.js';
import { findComment } from './postComment.service.js';

// Setting or taking back a like again changes nothing, as with the like of a post.
export async function addCommentLike(accountId: string, postId: string, id: string) {
  const { id: commentId } = await findComment(accountId, postId, id);
  await prisma.postCommentLike.createMany({ data: { commentId, accountId }, skipDuplicates: true });
  return { likes: await prisma.postCommentLike.count({ where: { commentId } }), liked: true };
}

export async function removeCommentLike(accountId: string, postId: string, id: string) {
  const { id: commentId } = await findComment(accountId, postId, id);
  await prisma.postCommentLike.deleteMany({ where: { commentId, accountId } });
  return { likes: await prisma.postCommentLike.count({ where: { commentId } }), liked: false };
}
