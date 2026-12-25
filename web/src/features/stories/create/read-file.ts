import { openPhoto, type PhotoProblem } from '@/shared/lib/photo-file';
import type { ChosenFile } from './draft';
import { frameColour } from './frame-colour';

// Opens a chosen file for the frame, or says why it does not suit.
export async function readFile(file: File): Promise<ChosenFile | PhotoProblem> {
  const photo = await openPhoto(file);
  if (typeof photo === 'string') return photo;
  return { file, ...photo, color: await frameColour(photo.preview) };
}
