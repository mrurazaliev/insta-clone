import { findOpenAccount } from '../lib/openTo.js';
import { prisma } from '../prisma.js';
import { avatarLink } from './file.service.js';

// What everybody who sees the posts of a person may know about the account: the month, not the day.
export async function readAbout(username: string, viewerId: string) {
  const id = await findOpenAccount(username, viewerId);
  const { avatarKey, createdAt } = await prisma.account.findUniqueOrThrow({ where: { id }, select: { avatarKey: true, createdAt: true } });
  return { username, avatar: await avatarLink(avatarKey), joined: createdAt.toISOString().slice(0, 7) };
}
