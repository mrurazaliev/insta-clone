import { centred } from './crop';
import type { Photo, Reason } from './draft';

// the server checks the same in backend/src/lib/recreatePhoto.ts
const maxBytes = 10 * 1024 * 1024;
const maxPixels = 50_000_000;
const previewSide = 1200;

// Opens a chosen file, or says why it does not suit.
export async function readPhoto(file: File): Promise<Photo | Reason> {
  try {
    if (!(await isPhoto(file))) return 'type';
    if (file.size > maxBytes) return 'weight';

    const image = await openImage(file);
    // the size is known before the browser unpacks the whole photo
    const { naturalWidth: width, naturalHeight: height } = image;
    if (width * height > maxPixels) return 'pixels';

    const preview = URL.createObjectURL(await makePreview(image));
    return { id: crypto.randomUUID(), name: file.name, file, preview, width, height, crop: centred };
  } catch {
    return 'broken';
  }
}

// By the first bytes: a name and a type can say anything.
async function isPhoto(file: File) {
  const start = String.fromCharCode(...new Uint8Array(await file.slice(0, 12).arrayBuffer()));
  return start.startsWith('\xff\xd8\xff') || start.startsWith('\x89PNG\r\n\x1a\n') || /^RIFF[^]{4}WEBP/.test(start);
}

// The browser turns a photo of a phone upright by itself.
export async function openImage(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = url;
    });
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Thirty photos of ten megabytes are too much for a phone to show, and an animation has to stand still.
async function makePreview(image: HTMLImageElement) {
  const { naturalWidth, naturalHeight } = image;
  const scale = Math.min(1, previewSide / Math.max(naturalWidth, naturalHeight));

  return drawJpeg(Math.max(1, Math.round(naturalWidth * scale)), Math.max(1, Math.round(naturalHeight * scale)), (canvas, width, height) =>
    canvas.drawImage(image, 0, 0, width, height),
  );
}

type Draw = (canvas: CanvasRenderingContext2D, width: number, height: number) => void;

export async function drawJpeg(width: number, height: number, draw: Draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  // JPEG has no transparency
  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, height);
  draw(context, width, height);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
  if (!blob) throw new Error('the canvas gave no photo');
  return blob;
}
