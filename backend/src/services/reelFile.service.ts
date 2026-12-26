import { randomUUID } from 'node:crypto';
import { BufferSource, Input, MP4 } from 'mediabunny';
import sharp from 'sharp';
import type { Prisma } from '../generated/prisma/client.js';
import { inTurn } from '../lib/inTurn.js';
import { lockAccount } from '../lib/lockAccount.js';
import { recreateWholePhoto } from '../lib/recreatePhoto.js';
import { rebuildVideo } from '../lib/video/rebuildVideo.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { deleteFile, saveFile } from './file.service.js';

const filesPerHour = 60;
const hour = 60 * 60_000;
// a window with a Reel can stay open for long, but a file must be gone within a day (012-AC14)
const unusedLifetime = 6 * hour;
// the site waits 120 seconds for a video
const videoPatience = 30_000;
const smallWidth = 480;

// Both save a file that waits for its Reel and return its id. Nobody gets a link to it before that.

export async function saveReelVideo(ownerId: string, file: Buffer) {
  const { video, hasSound } = await inTurn(async () => {
    const video = await rebuildVideo(file);
    return { video, hasSound: await checkReel(video) };
  });

  const { id, fileKey } = await addFile({ ownerId, kind: 'video', fileKey: randomUUID(), hasSound });
  await saveFile(video, 'video/mp4', fileKey, videoPatience);
  return markReady(id);
}

export async function saveReelCover(ownerId: string, file: Buffer) {
  const { large, small } = await inTurn(async () => {
    const { photo: large } = await recreateWholePhoto(file);
    return { large, small: await sharp(large).resize({ width: smallWidth, withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer() };
  });

  const smallKey = randomUUID();
  const { id, fileKey } = await addFile({ ownerId, kind: 'photo', fileKey: randomUUID(), smallKey });
  await Promise.all([saveFile(large, 'image/jpeg', fileKey), saveFile(small, 'image/jpeg', smallKey)]);
  return markReady(id);
}

// A Reel stands upright, as it is shown and not as it is stored. Says whether there is sound.
async function checkReel(video: Buffer) {
  const input = new Input({ formats: [MP4], source: new BufferSource(video) });
  try {
    const pictures = (await input.getPrimaryVideoTrack())!;
    if ((await pictures.getDisplayHeight()) <= (await pictures.getDisplayWidth())) throw new ApiError('video_rejected', { reason: 'horizontal' });
    return (await input.getPrimaryAudioTrack()) !== null;
  } finally {
    input.dispose();
  }
}

// the row comes before the files, so the database knows every file even if we stop halfway (ADR-0013)
const addFile = (data: Prisma.ReelFileUncheckedCreateInput) =>
  lockAccount(data.ownerId, async (tx) => {
    const lately = await tx.reelFile.count({ where: { ownerId: data.ownerId, createdAt: { gt: new Date(Date.now() - hour) } } });
    if (lately >= filesPerHour) throw new ApiError('too_many_requests');
    return tx.reelFile.create({ data });
  });

async function markReady(id: string) {
  await prisma.reelFile.update({ where: { id }, data: { ready: true } });
  return id;
}

// Deletes files that never got into a Reel. When the storage fails, the rest waits for the next time.
export async function deleteUnusedReelFiles() {
  const unused = { postId: null, createdAt: { lt: new Date(Date.now() - unusedLifetime) } };
  // first of all they can no longer join a Reel, or it would lose its file
  await prisma.reelFile.updateMany({ where: unused, data: { ready: false } });
  const files = await prisma.reelFile.findMany({ where: { ...unused, ready: false }, select: { id: true, fileKey: true, smallKey: true } });

  for (const { id, fileKey, smallKey } of files) {
    await Promise.all([deleteFile(fileKey), smallKey && deleteFile(smallKey)]);
    // the row goes last: without it nobody would know about the files
    await prisma.reelFile.deleteMany({ where: { id } });
  }
}
