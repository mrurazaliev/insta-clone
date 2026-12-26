import { publicFields } from '../lib/publicFields.js';
import { prisma } from '../prisma.js';
import type { AccountInput, UsernamesInput } from '../validation/account.schema.js';

export function updateAccount(id: string, data: AccountInput) {
  return prisma.account.update({ where: { id }, data, select: publicFields });
}

const namesInHint = 8;

// Names that begin with `start`, without the person who asks and without those already chosen.
export async function findUsernames(accountId: string, { start, without }: UsernamesInput) {
  // nobody can have such a name
  if (!/^[a-z0-9._]{1,30}$/.test(start)) return [];

  const found = await prisma.account.findMany({
    // an underscore means «any character» in a search, here it is only itself
    where: { username: { startsWith: start.replaceAll('_', '\\_'), notIn: without }, id: { not: accountId } },
    select: { username: true },
    orderBy: { username: 'asc' },
    take: namesInHint,
  });
  return found.map(({ username }) => username);
}
