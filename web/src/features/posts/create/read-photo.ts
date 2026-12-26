import { openFile, videoTypes } from '@/features/stories/create/read-file';
import type { FileProblem } from '@/features/stories/create/draft';
import { centred } from '@/shared/lib/crop';
import { photoTypes } from '@/shared/lib/photo-file';
import { plain } from '@/shared/lib/photo-look';
import type { Photo } from './draft';

// what the file dialog offers
export const slideTypes = `${photoTypes},${videoTypes}`;

// Opens a chosen file as a photo or a video of the post, or says why it does not suit.
export async function readPhoto(file: File): Promise<Photo | FileProblem> {
  try {
    const opened = await openFile(file);
    if (typeof opened === 'string') return opened;
    const { video, ...photo } = opened;
    // the window shows only the first frame
    if (video) URL.revokeObjectURL(video.url);
    return { id: crypto.randomUUID(), name: file.name, file, ...photo, crop: centred, look: plain, alt: '', video };
  } catch {
    // also a folder, or a file that is gone
    return 'broken';
  }
}
