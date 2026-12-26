import { centred } from '@/shared/lib/crop';
import { openPhoto, type PhotoProblem } from '@/shared/lib/photo-file';
import type { Photo } from './draft';

// Opens a chosen file as a photo of the post, or says why it does not suit.
export async function readPhoto(file: File): Promise<Photo | PhotoProblem> {
  const opened = await openPhoto(file);
  if (typeof opened === 'string') return opened;
  return { id: crypto.randomUUID(), name: file.name, file, ...opened, crop: centred, alt: '' };
}
