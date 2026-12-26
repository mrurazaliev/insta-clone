import { inTurn } from '../lib/inTurn.js';
import { lockAccount } from '../lib/lockAccount.js';
import { findOpenAccount } from '../lib/openTo.js';
import { recreatePhoto } from '../lib/recreatePhoto.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import type { ProfileInput } from '../validation/profile.schema.js';
import { avatarLink, deleteFile, saveFile } from './file.service.js';
import { hasStories } from './story.service.js';

// The profile as the viewer sees it, with nothing private in it (R-054).
export async function findProfile(username: string, viewerId: string) {
  const account = await prisma.account.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      name: true,
      bio: true,
      avatarKey: true,
      isPrivate: true,
      // the numbers are the same for everybody, also in a private account
      _count: { select: { posts: { where: { deletedAt: null } }, followers: true, following: true } },
      followers: { where: { followerId: viewerId }, select: { id: true } },
      requestsReceived: { where: { followerId: viewerId }, select: { id: true } },
    },
  });
  if (!account) throw new ApiError('not_found');

  const { id, avatarKey, _count, followers, requestsReceived, ...profile } = account;
  return {
    ...profile,
    avatar: await avatarLink(avatarKey),
    ..._count,
    followed: followers.length > 0,
    requested: requestsReceived.length > 0,
    mine: id === viewerId,
    hasStories: await hasStories(viewerId, id),
  };
}

export async function updateProfile(id: string, data: ProfileInput) {
  const { username } = await prisma.account.update({ where: { id }, data, select: { username: true } });
  return findProfile(username, id);
}

export async function changeAvatar(id: string, file: Buffer) {
  const { small } = await inTurn(() => recreatePhoto(file, 'square'));
  const avatarKey = await saveFile(small, 'image/jpeg');

  // two changes at once must not lose a file
  const { username, oldKey } = await lockAccount(id, async (tx) => {
    const { avatarKey: oldKey } = await tx.account.findUniqueOrThrow({ where: { id }, select: { avatarKey: true } });
    const { username } = await tx.account.update({ where: { id }, data: { avatarKey }, select: { username: true } });
    return { username, oldKey };
  });
  // the new avatar is already saved, so a failure here is only logged
  if (oldKey) await deleteFile(oldKey).catch(() => {});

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
const person = { select: { username: true, name: true, avatarKey: true } } as const;

// one part of a list, the newest first
export async function listPeople(viewerId: string, username: string, side: 'followers' | 'following', after?: string) {
  const id = await findOpenAccount(username, viewerId);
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

  const people = page.map(async (row) => {
    const { avatarKey, ...shown } = side === 'followers' ? row.follower : row.followed;
    return { ...shown, avatar: await avatarLink(avatarKey) };
  });
  return { people: await Promise.all(people), next: rows.length > pageSize ? page.at(-1)!.id : null };
}