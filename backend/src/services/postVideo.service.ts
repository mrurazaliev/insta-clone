import { randomUUID } from 'node:crypto';
import { BufferSource, Input, MP4 } from 'mediabunny';
import { inTurn } from '../lib/inTurn.js';
import { lockAccount } from '../lib/lockAccount.js';
import { rebuildVideo } from '../lib/video/rebuildVideo.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { isId } from '../validation/parse.js';
import { saveFile } from './file.service.js';

const videosPerHour = 60;
const hour = 60 * 60_000;
// the site waits 120 seconds for a video
const videoPatience = 30_000;

// Saves the video of a photo that waits for its post: the photo becomes its cover. Sent again, it changes nothing.
export async function savePostVideo(ownerId: string, photoId: string, file: Buffer) {
  const waiting = { id: photoId, ownerId, ready: true, postId: null };
  // looked at before the video is checked, which takes long
  const photo = isId(photoId) && (await prisma.photo.findFirst({ where: waiting, select: { video: { select: { ready: true } } } }));
  if (!photo) throw new ApiError('photos_missing');
  if (photo.video?.ready) return;

  const { video, hasSound } = await inTurn(async () => {
    const video = await rebuildVideo(file);
    return { video, hasSound: await isWithSound(video) };
  });

  // the row comes before the file, so the database knows every file even if we stop halfway (ADR-0013)
  const { fileKey } = await lockAccount(ownerId, async (tx) => {
    // changes nothing, but the cleaning waits for this row
    const { count } = await tx.photo.updateMany({ where: waiting, data: { ready: true } });
    if (count === 0) throw new ApiError('photos_missing');

    const lately = await tx.postVideo.count({ where: { photo: { ownerId }, photoId: { not: photoId }, createdAt: { gt: new Date(Date.now() - hour) } } });
    if (lately >= videosPerHour) throw new ApiError('too_many_requests');
    // the storage did not take it the last time: the same place is used again
    return tx.postVideo.upsert({ where: { photoId }, create: { photoId, fileKey: randomUUID(), hasSound }, update: { hasSound } });
  });

  await saveFile(video, 'video/mp4', fileKey, videoPatience);
  await prisma.postVideo.update({ where: { photoId }, data: { ready: true } });
}

async function isWithSound(video: Buffer) {
  const input = new Input({ formats: [MP4], source: new BufferSource(video) });
  try {
    return (await input.getPrimaryAudioTrack()) !== null;
  } finally {
    input.dispose();
  }
}
