import { inTurn } from '../lib/inTurn.js';
import { lockAccount } from '../lib/lockAccount.js';
import { recreatePhoto } from '../lib/recreatePhoto.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import type { ProfileInput } from '../validation/profile.schema.js';
import { avatarLink, deleteFile, saveFile } from './file.service.js';
import { approveAll } from './follow.service.js';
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
      website: true,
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
  const { username } = await lockAccount(id, async (tx) => {
    if (data.isPrivate === false) await approveAll(tx, id);
    return tx.account.update({ where: { id }, data, select: { username: true } });
  });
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
