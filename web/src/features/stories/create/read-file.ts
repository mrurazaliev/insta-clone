import { openPhoto, type OpenedPhoto } from '@/shared/lib/photo-file';
import type { ChosenFile, ChosenVideo, FileProblem } from './draft';
import { frameColour } from './frame-colour';

// what the file dialog offers besides photos
export const videoTypes = 'video/mp4,video/quicktime,video/webm';

// Opens a chosen file for the frame, or says why it does not suit.
export async function readFile(file: File): Promise<ChosenFile | FileProblem> {
  try {
    const opened = await openFile(file);
    if (typeof opened === 'string') return opened;
    return { file, ...opened, color: await frameColour(opened.preview) };
  } catch {
    // also a folder, or a file that is gone
    return 'broken';
  }
}

// A photo as it is, or a video with its first frame. Throws when it cannot be read.
export const openFile = async (file: File): Promise<(OpenedPhoto & { video?: ChosenVideo }) | FileProblem> =>
  (await isVideo(file)) ? openVideo(file) : openPhoto(file);

// By the first bytes, as with a photo. The library looks closer, but it is large: only a video needs it (ADR-0014).
async function isVideo(file: File) {
  const start = String.fromCharCode(...new Uint8Array(await file.slice(0, 12).arrayBuffer()));
  return start.startsWith('\x1a\x45\xdf\xa3') || /^[^]{4}(ftyp|moov|mdat|wide|free|skip)/.test(start);
}

async function openVideo(file: File) {
  const { readVideo } = await import('./video/read-video');
  return readVideo(file);
}
