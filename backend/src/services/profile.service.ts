import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import type { ProfileInput } from '../validation/profile.schema.js';

// The profile as the viewer sees it, with nothing private in it (R-054).
export async function findProfile(username: string, viewerId: string) {
  const account = await prisma.account.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      name: true,
      bio: true,
      _count: { select: { followers: true, following: true } },
      followers: { where: { followerId: viewerId }, select: { id: true } },
    },
  });
  if (!account) throw new ApiError('not_found');

  const { id, _count, followers, ...profile } = account;
  return { ...profile, ..._count, followed: followers.length > 0, mine: id === viewerId };
}

export async function updateProfile(id: string, data: ProfileInput) {
  const { username } = await prisma.account.update({ where: { id }, data, select: { username: true } });
  return findProfile(username, id);
}

export async function followAccount(username: string, viewerId: string) {
  const account = await prisma.account.findUnique({ where: { username }, select: { id: true } });
  if (!account) throw new ApiError('not_found');
  if (account.id === viewerId) throw new ApiError('bad_request');

  // a repeated request changes nothing
  await prisma.follow.createMany({ data: [{ followerId: viewerId, followedId: account.id }], skipDuplicates: true });
  return findProfile(username, viewerId);
}

export async function unfollowAccount(username: string, viewerId: string) {
  await prisma.follow.deleteMany({ where: { followerId: viewerId, followed: { username } } });
  return findProfile(username, viewerId);
}