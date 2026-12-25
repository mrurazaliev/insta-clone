import { randomUUID } from 'node:crypto';
import type { StoryKind } from '../generated/prisma/client.js';
import { inTurn } from '../lib/inTurn.js';
import { lockAccount } from '../lib/lockAccount.js';
import { rebuildVideo } from '../lib/video/rebuildVideo.js';
import { recreateWholePhoto } from '../lib/recreatePhoto.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { deleteFile, saveFile } from './file.service.js';

const filesPerHour = 60;
const hour = 60 * 60_000;
// a window with a Story can stay open for long, but a file must be gone within a day (010-AC47)
const unusedLifetime = 6 * hour;
// the site waits 120 seconds for a video
const videoPatience = 30_000;

// Saves a file that waits for its Story and returns its id. Nobody gets a link to it before that.
export async function saveStoryFile(ownerId: string, file: Buffer, kind: StoryKind) {
  const checked = await inTurn(() => (kind === 'video' ? rebuildVideo(file) : recreateWholePhoto(file)));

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

// Deletes files that never got into a Story. When the storage fails, the rest waits for the next time.
export async function deleteUnusedStoryFiles() {
  const unused = { storyId: null, createdAt: { lt: new Date(Date.now() - unusedLifetime) } };
  // first of all they can no longer join a Story, or it would lose its file
  await prisma.storyFile.updateMany({ where: unused, data: { ready: false } });
  const files = await prisma.storyFile.findMany({ where: { ...unused, ready: false }, select: { id: true, fileKey: true } });

  for (const { id, fileKey } of files) {
    await deleteFile(fileKey);
    // the row goes last: without it nobody would know about the file
    await prisma.storyFile.deleteMany({ where: { id } });
  }
}
