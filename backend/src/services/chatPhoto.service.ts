import { randomUUID } from 'node:crypto';
import { deleteUnused } from '../lib/deleteUnused.js';
import { inTurn } from '../lib/inTurn.js';
import { lockAccount } from '../lib/lockAccount.js';
import { recreateWholePhoto } from '../lib/recreatePhoto.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { saveFile } from './file.service.js';

const photosPerHour = 60;
const hour = 60 * 60_000;

// Saves a photo that waits for its message and returns its id. Nobody gets a link to it before that.
export async function saveChatPhoto(ownerId: string, file: Buffer) {
  const { photo, width, height } = await inTurn(() => recreateWholePhoto(file));

  // the row comes before the file, so the database knows every file even if we stop halfway (ADR-0013)
  const { id, fileKey } = await lockAccount(ownerId, async (tx) => {
    const lately = await tx.chatPhoto.count({ where: { ownerId, createdAt: { gt: new Date(Date.now() - hour) } } });
    if (lately >= photosPerHour) throw new ApiError('too_many_requests');
    return tx.chatPhoto.create({ data: { ownerId, width, height, fileKey: randomUUID() } });
  });

  await saveFile(photo, 'image/jpeg', fileKey);
  await prisma.chatPhoto.update({ where: { id }, data: { ready: true } });
  return id;
}

export function deleteUnusedChatPhotos() {
  const waiting = (before: Date) => ({ messageId: null, createdAt: { lt: before } });
  return deleteUnused({
    close: (before) => prisma.chatPhoto.updateMany({ where: waiting(before), data: { ready: false } }),
    findClosed: (before) => prisma.chatPhoto.findMany({ where: { ...waiting(before), ready: false }, select: { id: true, fileKey: true } }),
    forget: (id) => prisma.chatPhoto.deleteMany({ where: { id } }),
  });
}
