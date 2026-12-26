import { randomUUID } from 'node:crypto';
import type { Shape } from '../generated/prisma/client.js';
import { deleteUnused } from '../lib/deleteUnused.js';
import { inTurn } from '../lib/inTurn.js';
import { lockAccount } from '../lib/lockAccount.js';
import { recreatePhoto } from '../lib/recreatePhoto.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { saveFile } from './file.service.js';

const photosPerHour = 600;
const hour = 60 * 60_000;

// Saves a photo that waits for its post and returns its id. Nobody gets a link to it before that.
export async function savePhoto(ownerId: string, file: Buffer, shape: Shape) {
  const { large, small } = await inTurn(() => recreatePhoto(file, shape));

  // the row comes before the files, so the database knows every file even if we stop halfway (ADR-0013)
  const { id, fileKey, smallKey } = await lockAccount(ownerId, async (tx) => {
    const lately = await tx.photo.count({ where: { ownerId, createdAt: { gt: new Date(Date.now() - hour) } } });
    if (lately >= photosPerHour) throw new ApiError('too_many_requests');
    return tx.photo.create({ data: { ownerId, shape, fileKey: randomUUID(), smallKey: randomUUID() } });
  });

  await Promise.all([saveFile(large, 'image/jpeg', fileKey), saveFile(small, 'image/jpeg', smallKey)]);
  await prisma.photo.update({ where: { id }, data: { ready: true } });
  return id;
}

// Deletes photos that never got into a post, with their videos (005-AC24, 029-AC17).
export function deleteUnusedPhotos() {
  const waiting = (before: Date) => ({ postId: null, createdAt: { lt: before } });
  return deleteUnused({
    close: (before) => prisma.photo.updateMany({ where: waiting(before), data: { ready: false } }),
    findClosed: (before) =>
      prisma.photo.findMany({
        where: { ...waiting(before), ready: false },
        select: { id: true, fileKey: true, smallKey: true, video: { select: { fileKey: true } } },
      }),
    forget: (id) => prisma.photo.deleteMany({ where: { id } }),
  });
}
