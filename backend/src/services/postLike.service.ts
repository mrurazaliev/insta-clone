import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { isId } from '../validation/parse.js';
import { available } from './post.service.js';

// The post that is liked or commented, if this person may see it.
export async function findPost(viewerId: string, id: string) {
  const post = isId(id) && (await prisma.post.findFirst({ where: { AND: [available(viewerId), { id }] }, select: { id: true, authorId: true } }));
  if (!post) throw new ApiError('not_found');
  return post;
}

// Setting or taking back a like again changes nothing: the first date stays.
export async function addLike(accountId: string, postId: string) {
  await findPost(accountId, postId);
  await prisma.postLike.createMany({ data: { postId, accountId }, skipDuplicates: true });
  return { likes: await prisma.postLike.count({ where: { postId } }), liked: true };
}

export async function removeLike(accountId: string, postId: string) {
  await findPost(accountId, postId);
  await prisma.postLike.deleteMany({ where: { postId, accountId } });
  return { likes: await prisma.postLike.count({ where: { postId } }), liked: false };
}
