import type { Prisma } from '../generated/prisma/client.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';

// Whose posts, Stories and lists a person may see: the only place that decides it (008).
export const openTo = (viewerId: string) =>
  ({ OR: [{ isPrivate: false }, { id: viewerId }, { followers: { some: { followerId: viewerId } } }] }) satisfies Prisma.AccountWhereInput;

// The account with this name, if the viewer may see what it has.
export async function findOpenAccount(username: string, viewerId: string) {
  const open = await prisma.account.findFirst({ where: { AND: [{ username }, openTo(viewerId)] }, select: { id: true } });
  if (open) return open.id;

  const closed = await prisma.account.findUnique({ where: { username }, select: { id: true } });
  throw new ApiError(closed ? 'forbidden' : 'not_found');
}
