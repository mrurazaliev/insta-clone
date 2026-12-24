import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import type { ProfileInput } from '../validation/profile.schema.js';

// everything other people may see (R-054)
const profileFields = { username: true, name: true, bio: true } as const;

export async function findProfile(username: string) {
  const profile = await prisma.account.findUnique({ where: { username }, select: profileFields });
  if (!profile) throw new ApiError('not_found');
  return profile;
}

export function updateProfile(id: string, data: ProfileInput) {
  return prisma.account.update({ where: { id }, data, select: profileFields });
}