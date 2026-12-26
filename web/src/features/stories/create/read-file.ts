import { openPhoto } from '@/shared/lib/photo-file';
import type { ChosenFile, FileProblem } from './draft';
import { frameColour } from './frame-colour';

// what the file dialog offers besides photos
export const videoTypes = 'video/mp4,video/quicktime,video/webm';

// Opens a chosen file for the frame, or says why it does not suit.
export async function readFile(file: File): Promise<ChosenFile | FileProblem> {
  try {
    const opened = (await isVideo(file)) ? await openVideo(file) : await openPhoto(file);
    if (typeof opened === 'string') return opened;
    return { file, ...opened, color: await frameColour(opened.preview) };
  } catch {
    // also a folder, or a file that is gone
    return 'broken';
  }
}

// By the first bytes, as with a photo. The library looks closer, but it is large: only a video needs it (ADR-0014).
async function isVideo(file: File) {
  const start = String.fromCharCode(...new Uint8Array(await file.slice(0, 12).arrayBuffer()));
  return start.startsWith('\x1a\x45\xdf\xa3') || /^[^]{4}(ftyp|moov|mdat|wide|free|skip)/.test(start);
}

async function openVideo(file: File) {
  const { readVideo } = await import('./video/read-video');
  return readVideo(file);
}
