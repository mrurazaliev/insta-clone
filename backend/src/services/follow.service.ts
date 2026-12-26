import type { Prisma } from '../generated/prisma/client.js';
import { lockAccount } from '../lib/lockAccount.js';
import { acceptFrom, acceptRequests } from '../lib/messageRequests.js';
import { findOpenAccount } from '../lib/openTo.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { avatarLink } from './file.service.js';

const pageSize = 20;
const personFields = { username: true, name: true, avatarKey: true } satisfies Prisma.AccountSelect;

type SavedPerson = Prisma.AccountGetPayload<{ select: typeof personFields }>;

async function findId(username: string) {
  const account = await prisma.account.findUnique({ where: { username }, select: { id: true } });
  if (!account) throw new ApiError('not_found');
  return account.id;
}

// An open account is followed at once, a private one gets a request. A repeated one changes nothing.
// Whatever changes who follows an account goes in turn, so a request cannot slip in while it is being opened.
export async function followAccount(username: string, followerId: string) {
  const followedId = await findId(username);
  if (followedId === followerId) throw new ApiError('bad_request');
  const pair = { followerId, followedId };

  await lockAccount(followedId, async (tx) => {
    const { isPrivate } = await tx.account.findUniqueOrThrow({ where: { id: followedId }, select: { isPrivate: true } });
    if (!isPrivate) {
      await tx.follow.createMany({ data: pair, skipDuplicates: true });
      return;
    }
    const follows = await tx.follow.findUnique({ where: { followerId_followedId: pair }, select: { id: true } });
    if (!follows) await tx.followRequest.createMany({ data: pair, skipDuplicates: true });
  });
}

// Takes back the request as well, if it still waits.
export async function unfollowAccount(username: string, followerId: string) {
  const followedId = await findId(username);
  const where = { followerId, followedId };

  await lockAccount(followedId, async (tx) => {
    await tx.followRequest.deleteMany({ where });
    await tx.follow.deleteMany({ where });
  });
}

export async function approveRequest(ownerId: string, username: string) {
  const followerId = await findId(username);
  const pair = { followerId, followedId: ownerId };

  await lockAccount(ownerId, async (tx) => {
    const { count } = await tx.followRequest.deleteMany({ where: pair });
    // it was taken back or already answered
    if (count === 0) throw new ApiError('not_found');
    await tx.follow.createMany({ data: pair, skipDuplicates: true });
    await acceptFrom(tx, ownerId, followerId);
  });
}

// Nobody waits for an open account: everybody who has asked becomes a follower, and whoever wrote may go on.
export async function approveAll(tx: Prisma.TransactionClient, ownerId: string) {
  const where = { followedId: ownerId };
  const asked = await tx.followRequest.findMany({ where, select: { followerId: true, followedId: true }, orderBy: { id: 'asc' } });
  await tx.follow.createMany({ data: asked, skipDuplicates: true });
  await tx.followRequest.deleteMany({ where });
  await acceptRequests(tx, { waitsForId: ownerId });
}

// The person is not told. The second time changes nothing.
export async function declineRequest(ownerId: string, username: string) {
  await prisma.followRequest.deleteMany({ where: { followedId: ownerId, follower: { username } } });
}

export async function removeFollower(ownerId: string, username: string) {
  await prisma.follow.deleteMany({ where: { followedId: ownerId, follower: { username } } });
}

export async function listRequests(ownerId: string, after?: string) {
  const where = { followedId: ownerId };
  const [count, rows] = await Promise.all([
    prisma.followRequest.count({ where }),
    prisma.followRequest.findMany({
      where: { ...where, id: after && { lt: after } },
      orderBy: { id: 'desc' },
      take: pageSize + 1,
      select: { id: true, follower: { select: personFields } },
    }),
  ]);
  return { count, ...(await toPage(rows.map(({ id, follower }) => ({ id, person: follower })))) };
}

export async function listPeople(viewerId: string, username: string, side: 'followers' | 'following', after?: string) {
  const id = await findOpenAccount(username, viewerId);
  const rows = await prisma.follow.findMany({
    where: { ...(side === 'followers' ? { followedId: id } : { followerId: id }), id: after && { lt: after } },
    orderBy: { id: 'desc' },
    take: pageSize + 1,
    select: { id: true, follower: { select: personFields }, followed: { select: personFields } },
  });
  return toPage(rows.map(({ id, follower, followed }) => ({ id, person: side === 'followers' ? follower : followed })));
}

// One part of a list. One row more than it shows says whether there is a next part.
async function toPage(rows: { id: string; person: SavedPerson }[]) {
  const page = rows.slice(0, pageSize);
  const people = page.map(async ({ person: { avatarKey, ...person } }) => ({ ...person, avatar: await avatarLink(avatarKey) }));
  return { people: await Promise.all(people), next: rows.length > pageSize ? page.at(-1)!.id : null };
}
