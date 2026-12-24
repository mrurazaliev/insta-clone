import { randomUUID } from 'node:crypto';
import type { Shape } from '../generated/prisma/client.js';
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

// A large photo takes up to half of the server's memory, so they are recreated one by one (ADR-0012).
let last: Promise<unknown> = Promise.resolve();

function inTurn<T>(work: () => Promise<T>) {
  const result = last.then(work);
  last = result.catch(() => {});
  return result;
}
