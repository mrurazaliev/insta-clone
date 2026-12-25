import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../prisma.js';
import { fileLink } from './file.service.js';

const peopleInSearch = 30;

// People with this text in the username or in the name. A closed account is found too: only its posts are hidden (R-011).
export async function searchPeople(text: string) {
  // these characters mean «anything» in a search, here they are only themselves
  const part = text.replace(/[\\%_]/g, '\\$&');
  const begins: Prisma.AccountWhereInput = { username: { startsWith: part, mode: 'insensitive' } };
  const has: Prisma.AccountWhereInput = {
    OR: [{ username: { contains: part, mode: 'insensitive' } }, { name: { contains: part, mode: 'insensitive' } }],
  };
  const read = (where: Prisma.AccountWhereInput, take: number) =>
    prisma.account.findMany({ where, select: { username: true, name: true, avatarKey: true }, orderBy: { username: 'asc' }, take });

  // one more, to know whether there are others
  const wanted = peopleInSearch + 1;
  const first = await read(begins, wanted);
  const rest = first.length < wanted ? await read({ AND: [has, { NOT: begins }] }, wanted - first.length) : [];
  const found = [...first, ...rest];

  const people = found.slice(0, peopleInSearch).map(async ({ avatarKey, ...person }) => ({
    ...person,
    avatar: avatarKey ? await fileLink(avatarKey) : null,
  }));
  return { people: await Promise.all(people), more: found.length > peopleInSearch };
}
