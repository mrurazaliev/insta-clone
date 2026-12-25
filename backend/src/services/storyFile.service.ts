import { randomUUID } from 'node:crypto';
import type { StoryKind } from '../generated/prisma/client.js';
import { deleteUnused } from '../lib/deleteUnused.js';
import { inTurn } from '../lib/inTurn.js';
import { lockAccount } from '../lib/lockAccount.js';
import { rebuildVideo } from '../lib/video/rebuildVideo.js';
import { recreateWholePhoto } from '../lib/recreatePhoto.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { saveFile } from './file.service.js';

const filesPerHour = 60;
const hour = 60 * 60_000;
// the site waits 120 seconds for a video
const videoPatience = 30_000;

// Saves a file that waits for its Story and returns its id. Nobody gets a link to it before that.
export async function saveStoryFile(ownerId: string, file: Buffer, kind: StoryKind) {
  const checked = await inTurn(() => (kind === 'video' ? rebuildVideo(file) : recreateWholePhoto(file).then(({ photo }) => photo)));

  // the row comes before the file, so the database knows every file even if we stop halfway (ADR-0013)
  const { id, fileKey } = await lockAccount(ownerId, async (tx) => {
    const lately = await tx.storyFile.count({ where: { ownerId, createdAt: { gt: new Date(Date.now() - hour) } } });
    if (lately >= filesPerHour) throw new ApiError('too_many_requests');
    return tx.storyFile.create({ data: { ownerId, kind, fileKey: randomUUID() } });
  });

  if (kind === 'video') await saveFile(checked, 'video/mp4', fileKey, videoPatience);
  else await saveFile(checked, 'image/jpeg', fileKey);
  await prisma.storyFile.update({ where: { id }, data: { ready: true } });
  return id;
}

export function deleteUnusedStoryFiles() {
  const waiting = (before: Date) => ({ storyId: null, createdAt: { lt: before } });
  return deleteUnused({
    close: (before) => prisma.storyFile.updateMany({ where: waiting(before), data: { ready: false } }),
    findClosed: (before) => prisma.storyFile.findMany({ where: { ...waiting(before), ready: false }, select: { id: true, fileKey: true } }),
    forget: (id) => prisma.storyFile.deleteMany({ where: { id } }),
  });
}
