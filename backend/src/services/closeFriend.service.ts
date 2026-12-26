import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { avatarLink } from './file.service.js';

const pageSize = 20;

// One part of my followers, the newest first, and which of them are close friends. Only the owner ever sees this (R-054).
export async function listFollowers(ownerId: string, after?: string) {
  const rows = await prisma.follow.findMany({
    where: { followedId: ownerId, ...(after && { id: { lt: after } }) },
    orderBy: { id: 'desc' },
    // one more, to know whether there is a next part
    take: pageSize + 1,
    select: { id: true, follower: { select: { username: true, name: true, avatarKey: true } }, closeFriend: { select: { ownerId: true } } },
  });
  const page = rows.slice(0, pageSize);

  const people = page.map(async ({ follower: { avatarKey, ...person }, closeFriend }) => ({
    ...person,
    avatar: await avatarLink(avatarKey),
    close: closeFriend !== null,
  }));
  return { people: await Promise.all(people), next: rows.length > pageSize ? page.at(-1)!.id : null };
}

// The row hangs on the follow itself, so whoever unfollows leaves the list (015, D1).
export async function addCloseFriend(ownerId: string, username: string) {
  const follow = await prisma.follow.findFirst({ where: { followedId: ownerId, follower: { username } }, select: { followerId: true } });
  if (!follow) throw new ApiError('not_found');
  await prisma.closeFriend.createMany({ data: { ownerId, friendId: follow.followerId }, skipDuplicates: true });
}

export async function removeCloseFriend(ownerId: string, username: string) {
  await prisma.closeFriend.deleteMany({ where: { ownerId, follow: { follower: { username } } } });
}
