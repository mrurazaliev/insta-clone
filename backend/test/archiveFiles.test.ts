import { beforeEach, expect, it, vi } from 'vitest';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

const storage = await startStorage();
const { prisma } = await import('../src/prisma.js');
const { deleteUnusedPhotos } = await import('../src/services/photo.service.js');
const { deleteUnusedReelFiles } = await import('../src/services/reelFile.service.js');
const { deleteUnusedStoryFiles } = await import('../src/services/storyFile.service.js');
const { newPerson, savedPost, waitingPhotos } = await import('./posts.js');
const { savedReel, waitingReelFile } = await import('./reels.js');
const { deleteStories, hoursAgo, savedStory, waitingFile } = await import('./stories.js');
const { createApp } = await import('../src/app.js');

vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Person;

beforeEach(async () => {
  storage.files.clear();
  await prisma.highlight.deleteMany();
  await deleteStories();
  await prisma.photo.deleteMany();
  await prisma.reelFile.deleteMany();
  await prisma.post.deleteMany();
  anna = await newPerson(app);
});

const put = (keys: (string | null)[]) => {
  for (const key of keys) if (key) storage.files.set(key, { body: Buffer.from('a file'), type: 'image/jpeg', cacheControl: '' });
};

it('[016-AC20] cleaning leaves files of the archive and of Highlights, and still deletes unused ones', async () => {
  const expired = await savedStory(anna.id, { createdAt: hoursAgo(30) });
  const kept = await savedStory(anna.id);
  const folder = await prisma.highlight.create({ data: { ownerId: anna.id, name: 'Keep' } });
  await prisma.highlightStory.create({ data: { highlightId: folder.id, storyId: kept.id } });
  const unusedStory = await waitingFile(anna.id, { createdAt: hoursAgo(6.1) });

  const hidden = await savedPost(anna.id, { deletedAt: hoursAgo(2) });
  const unusedPhoto = (await waitingPhotos(anna.id, 1, { createdAt: hoursAgo(6.1) }))[0]!;

  const reel = await savedReel(anna.id, { deletedAt: hoursAgo(2) });
  const unusedReel = await waitingReelFile(anna.id, 'video', { createdAt: hoursAgo(6.1) });

  await prisma.storyFile.updateMany({ where: { ownerId: anna.id }, data: { createdAt: hoursAgo(7) } });
  await prisma.photo.updateMany({ where: { ownerId: anna.id }, data: { createdAt: hoursAgo(7) } });
  await prisma.reelFile.updateMany({ where: { ownerId: anna.id }, data: { createdAt: hoursAgo(7) } });

  put([
    expired.file.fileKey,
    kept.file.fileKey,
    unusedStory.fileKey,
    ...hidden.photos.flatMap(({ fileKey, smallKey }) => [fileKey, smallKey]),
    unusedPhoto.fileKey,
    unusedPhoto.smallKey,
    reel.video.fileKey,
    reel.cover.fileKey,
    reel.cover.smallKey,
    unusedReel.fileKey,
  ]);

  await deleteUnusedStoryFiles();
  await deleteUnusedPhotos();
  await deleteUnusedReelFiles();

  expect(storage.files.has(expired.file.fileKey)).toBe(true);
  expect(storage.files.has(kept.file.fileKey)).toBe(true);
  expect(hidden.photos.every(({ fileKey, smallKey }) => storage.files.has(fileKey) && storage.files.has(smallKey))).toBe(true);
  expect(storage.files.has(reel.video.fileKey)).toBe(true);
  expect(storage.files.has(reel.cover.fileKey)).toBe(true);

  expect(storage.files.has(unusedStory.fileKey)).toBe(false);
  expect(storage.files.has(unusedPhoto.fileKey)).toBe(false);
  expect(storage.files.has(unusedReel.fileKey)).toBe(false);
});
