import { randomUUID } from 'node:crypto';
import type { Shape } from '../generated/prisma/client.js';
import { lockAccount } from '../lib/lockAccount.js';
import { recreatePhoto } from '../lib/recreatePhoto.js';
import { ApiError } from '../middlewares/errors.js';
import { logger } from '../middlewares/logger.js';
import { prisma } from '../prisma.js';
import { deleteFile, saveFile } from './file.service.js';

const photosPerHour = 600;
const hour = 60 * 60_000;
// a window with a post can stay open for long, but a photo must be gone within a day (005-AC24)
const unusedLifetime = 6 * hour;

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

// Deletes photos that never got into a post. When the storage fails, the rest waits for the next time.
export async function deleteUnusedPhotos() {
  const unused = { postId: null, createdAt: { lt: new Date(Date.now() - unusedLifetime) } };
  // first of all they can no longer join a post, or it would lose its files
  await prisma.photo.updateMany({ where: unused, data: { ready: false } });
  const photos = await prisma.photo.findMany({ where: { ...unused, ready: false }, select: { id: true, fileKey: true, smallKey: true } });

  for (const { id, fileKey, smallKey } of photos) {
    await Promise.all([deleteFile(fileKey), deleteFile(smallKey)]);
    // the row goes last: without it nobody would know about the files
    await prisma.photo.deleteMany({ where: { id } });
  }
}

// The free server sleeps when nobody comes, so it cleans when it starts too, not only every hour.
export function keepDeletingUnusedPhotos() {
  const run = () => deleteUnusedPhotos().catch((err) => logger.error(err, 'Unused photos were not deleted'));
  void run();
  setInterval(run, hour);
}

// A large photo takes up to half of the server's memory, so they are recreated one by one (ADR-0012).
let last: Promise<unknown> = Promise.resolve();

export function inTurn<T>(work: () => Promise<T>) {
  const result = last.then(work);
  last = result.catch(() => {});
  return result;
}
