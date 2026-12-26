import { prisma } from '../prisma.js';
import { fileLink } from './file.service.js';

const recommended = 5;

// The most popular people the viewer does not follow yet and has not asked; among equally popular ones the newer account is first.
export async function recommendPeople(viewerId: string) {
  const found = await prisma.account.findMany({
    where: { id: { not: viewerId }, followers: { none: { followerId: viewerId } }, requestsReceived: { none: { followerId: viewerId } } },
    orderBy: [{ followers: { _count: 'desc' } }, { createdAt: 'desc' }, { id: 'desc' }],
    take: recommended,
    select: { username: true, name: true, avatarKey: true },
  });

  const people = found.map(async ({ avatarKey, ...person }) => ({ ...person, avatar: avatarKey ? await fileLink(avatarKey) : null }));
  return { people: await Promise.all(people) };
}
