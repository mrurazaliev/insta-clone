import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { available } from './post.service.js';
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
      _count: { select: { posts: { where: available }, followers: true, following: true } },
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

async function findId(username: string) {
  const account = await prisma.account.findUnique({ where: { username }, select: { id: true } });
  if (!account) throw new ApiError('not_found');
  return account.id;
}

export async function followAccount(username: string, viewerId: string) {
  const followedId = await findId(username);
  if (followedId === viewerId) throw new ApiError('bad_request');

  // a repeated request changes nothing
  await prisma.follow.createMany({ data: [{ followerId: viewerId, followedId }], skipDuplicates: true });
  return findProfile(username, viewerId);
}

export async function unfollowAccount(username: string, viewerId: string) {
  await prisma.follow.deleteMany({ where: { followerId: viewerId, followed: { username } } });
  return findProfile(username, viewerId);
}

const pageSize = 20;
const person = { select: { username: true, name: true } } as const;

// one part of a list, the newest first
export async function listPeople(username: string, side: 'followers' | 'following', after?: string) {
  const id = await findId(username);
  const rows = await prisma.follow.findMany({
    where: {
      ...(side === 'followers' ? { followedId: id } : { followerId: id }),
      ...(after ? { id: { lt: after } } : {}),
    },
    orderBy: { id: 'desc' },
    // one more, to know whether there is a next part
    take: pageSize + 1,
    select: { id: true, follower: person, followed: person },
  });
  const page = rows.slice(0, pageSize);

  return {
    people: page.map((row) => (side === 'followers' ? row.follower : row.followed)),
    next: rows.length > pageSize ? page.at(-1)!.id : null,
  };
}