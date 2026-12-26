import { randomUUID } from 'node:crypto';
import type { Prisma } from '../generated/prisma/client.js';
import { deleteUnused } from '../lib/deleteUnused.js';
import { inTurn } from '../lib/inTurn.js';
import { lockAccount } from '../lib/lockAccount.js';
import { recreateWholePhoto } from '../lib/recreatePhoto.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { isId } from '../validation/parse.js';
import type { NewInstant } from '../validation/instant.schema.js';
import { avatarLink, deleteFile, fileLink, saveFile } from './file.service.js';

const minute = 60_000;
const hour = 60 * minute;
const photosPerHour = 60;
const instantsPerHour = 20;
const lifetime = 24 * hour;
// a link that was given at the very end works for 15 minutes more
const fileLifetime = lifetime + 15 * minute;
// for how long an opening whose answer was lost can be repeated
const repeatTime = minute;

const ago = (time: number) => new Date(Date.now() - time);

// Saves a photo that waits to be sent and returns its id. Nobody gets a link to it before that.
export async function saveInstantPhoto(authorId: string, file: Buffer) {
  const { photo } = await inTurn(() => recreateWholePhoto(file));

  // the row comes before the file, so the database knows every file even if we stop halfway (ADR-0013)
  const { id, fileKey } = await lockAccount(authorId, async (tx) => {
    const lately = await tx.instant.count({ where: { authorId, createdAt: { gt: ago(hour) } } });
    if (lately >= photosPerHour) throw new ApiError('too_many_requests');
    return tx.instant.create({ data: { authorId, fileKey: randomUUID() } });
  });

  await saveFile(photo, 'image/jpeg', fileKey);
  await prisma.instant.update({ where: { id }, data: { ready: true } });
  return id;
}

async function findRecipients(tx: Prisma.TransactionClient, authorId: string, to: NewInstant['to']) {
  if (to === 'close') {
    const friends = await tx.closeFriend.findMany({ where: { ownerId: authorId }, select: { friendId: true } });
    return friends.map(({ friendId }) => friendId);
  }
  // those who follow me and whom I follow
  const follows = await tx.follow.findMany({
    where: { followedId: authorId, follower: { followers: { some: { followerId: authorId } } } },
    select: { followerId: true },
  });
  return follows.map(({ followerId }) => followerId);
}

// Who gets it is decided now and written down: later changes of the group change nothing. The same `requestId`
// again sends nothing: the site repeats a request when the answer was lost (ADR-0013). Says whether it was sent now.
export function sendInstant(authorId: string, { requestId, photo, to }: NewInstant) {
  return lockAccount(authorId, async (tx) => {
    if (await tx.instant.findUnique({ where: { authorId_requestId: { authorId, requestId } }, select: { id: true } })) return false;

    const lately = await tx.instant.count({ where: { authorId, sentAt: { gt: ago(hour) } } });
    if (lately >= instantsPerHour) throw new ApiError('too_many_requests');
    const recipients = await findRecipients(tx, authorId, to);
    if (recipients.length === 0) throw new ApiError('no_recipients');

    const { count } = await tx.instant.updateMany({
      where: { id: photo, authorId, ready: true, sentAt: null },
      data: { requestId, sentAt: new Date() },
    });
    if (count === 0) throw new ApiError('photos_missing');
    await tx.instantRecipient.createMany({ data: recipients.map((accountId) => ({ instantId: photo, accountId })) });
    return true;
  });
}

// What this person can still open. The only place that decides it (R-052).
const waitingFor = (accountId: string) =>
  ({ accountId, openedAt: null, instant: { sentAt: { gt: ago(lifetime) } } }) satisfies Prisma.InstantRecipientWhereInput;

// The authors of what was not opened, the newest first, each with their Instants from old to new.
export async function readWaiting(accountId: string) {
  const rows = await prisma.instantRecipient.findMany({
    where: waitingFor(accountId),
    select: { instantId: true, instant: { select: { author: { select: { username: true, avatarKey: true } } } } },
    orderBy: [{ instant: { sentAt: 'desc' } }, { instantId: 'desc' }],
  });

  const authors = new Map<string, typeof rows>();
  for (const row of rows) {
    const { username } = row.instant.author;
    authors.set(username, [...(authors.get(username) ?? []), row]);
  }
  return Promise.all(
    [...authors].map(async ([username, theirs]) => ({
      username,
      avatar: await avatarLink(theirs[0]!.instant.author.avatarKey),
      instants: theirs.map(({ instantId }) => instantId).reverse(),
    })),
  );
}

// An Instant is opened once. The link is given only here; the same `requestId` gets it again for a minute.
export async function openInstant(accountId: string, instantId: string, requestId: string) {
  const mine = isId(instantId) && { instantId, accountId };
  if (!mine) throw new ApiError('not_found');

  if (await prisma.instantRecipient.findFirst({ where: { AND: [mine, waitingFor(accountId)] }, select: { instantId: true } })) {
    // of many requests at once only one finds it not opened
    await prisma.instantRecipient.updateMany({ where: { ...mine, openedAt: null }, data: { openedAt: new Date(), openRequest: requestId } });
  }
  const opened = await prisma.instantRecipient.findFirst({
    where: { ...mine, openRequest: requestId, openedAt: { gt: ago(repeatTime) } },
    select: { instant: { select: { fileKey: true, sentAt: true } } },
  });
  if (!opened) throw new ApiError('not_found');
  return { link: await fileLink(opened.instant.fileKey), createdAt: opened.instant.sentAt };
}

// Deletes the photos that were not sent and the Instants whose time is over.
export async function cleanInstants() {
  const waiting = (before: Date) => ({ sentAt: null, createdAt: { lt: before } });
  await deleteUnused({
    close: (before) => prisma.instant.updateMany({ where: waiting(before), data: { ready: false } }),
    findClosed: (before) => prisma.instant.findMany({ where: { ...waiting(before), ready: false }, select: { id: true, fileKey: true } }),
    forget: (id) => prisma.instant.deleteMany({ where: { id } }),
  });

  const over = await prisma.instant.findMany({ where: { sentAt: { lt: ago(fileLifetime) } }, select: { id: true, fileKey: true } });
  for (const { id, fileKey } of over) {
    await deleteFile(fileKey);
    // the row goes last: without it nobody would know about the file
    await prisma.instant.deleteMany({ where: { id } });
  }
}
