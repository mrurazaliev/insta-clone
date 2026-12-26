import { deleteFile } from '../services/file.service.js';

// a window can stay open for long, but a file must be gone within a day (010-AC47, 009-AC28)
const unusedLifetime = 6 * 60 * 60_000;

// a photo of a post has a small copy and can be the cover of a video
type Waiting = { id: string; fileKey: string; smallKey?: string; video?: { fileKey: string } | null };
type Table = {
  // files that wait since before this time can no longer be used, or whoever took one would lose it
  close: (before: Date) => Promise<unknown>;
  findClosed: (before: Date) => Promise<Waiting[]>;
  forget: (id: string) => Promise<unknown>;
};

// Deletes files that were sent and never used. When the storage fails, the rest waits for the next time.
export async function deleteUnused({ close, findClosed, forget }: Table) {
  const before = new Date(Date.now() - unusedLifetime);
  await close(before);

  for (const { id, fileKey, smallKey, video } of await findClosed(before)) {
    await deleteFile(fileKey);
    if (smallKey) await deleteFile(smallKey);
    if (video) await deleteFile(video.fileKey);
    // the row goes last: without it nobody would know about the file
    await forget(id);
  }
}
