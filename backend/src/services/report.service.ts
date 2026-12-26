import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import type { Reason } from '../validation/report.schema.js';
import { findPost } from './postLike.service.js';

// One report of a person about a post: sent again it changes nothing, the first reason stays.
export async function reportPost(accountId: string, postId: string, reason: Reason) {
  const { authorId } = await findPost(accountId, postId);
  if (authorId === accountId) throw new ApiError('forbidden');
  await prisma.postReport.createMany({ data: { postId, accountId, reason }, skipDuplicates: true });
}
