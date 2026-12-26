import sharp, { type Sharp } from 'sharp';
import { ApiError } from '../middlewares/errors.js';

// the free server has little memory: no cache, one thread
sharp.cache(false);
sharp.concurrency(1);

// width to height
const ratios = { square: 1, portrait: 4 / 5, landscape: 1.91 };
export type Shape = keyof typeof ratios;

export const maxPhotoWeight = 10 * 1024 * 1024;
const maxPixels = 50_000_000;

const largeWidth = 1080;
const smallWidth = 480;

// the frame of a Story
const frame = { width: 1080, height: 1920 };

// Why a file was not accepted: not a photo, too heavy, too many pixels, cannot be opened.
export class PhotoRejected extends ApiError {
  constructor(readonly reason: 'type' | 'weight' | 'pixels' | 'broken') {
    super('photo_rejected', { reason });
  }
}

// Nothing of the sent file is kept: both sizes are new JPEG files, without the place and the camera (ADR-0012).
export async function recreatePhoto(file: Buffer, shape: Shape) {
  const { photo, width, height } = await openPhoto(file);

  const large = await toJpeg(photo.resize(sizeInShape(width, height, ratios[shape])));
  const small = await sharp(large).resize({ width: smallWidth, withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();

  return { large, small };
}

// The same for a Story and a chat: the whole photo, upright, inside the frame. Also its new size.
export async function recreateWholePhoto(file: Buffer) {
  const { photo } = await openPhoto(file);
  const whole = photo.autoOrient().resize({ ...frame, fit: 'inside', withoutEnlargement: true });
  const { data, info } = await orBroken(jpegOf(whole).toBuffer({ resolveWithObject: true }));
  return { photo: data, width: info.width, height: info.height };
}

async function openPhoto(file: Buffer) {
  if (!isPhoto(file)) throw new PhotoRejected('type');
  if (file.length > maxPhotoWeight) throw new PhotoRejected('weight');

  // the number of pixels is checked here, before the photo is unpacked
  const photo = sharp(file, { limitInputPixels: false });
  const { width, height } = await orBroken(photo.metadata());
  if (width * height > maxPixels) throw new PhotoRejected('pixels');

  return { photo, width, height };
}

const jpegOf = (photo: Sharp) => photo.flatten({ background: 'white' }).jpeg({ quality: 82 });
const toJpeg = (photo: Sharp) => orBroken(jpegOf(photo).toBuffer());

// The name and the declared type of a file can lie, its first bytes are what we go by.
function isPhoto(file: Buffer) {
  const start = file.toString('latin1', 0, 12);
  return start.startsWith('\xff\xd8\xff') || start.startsWith('\x89PNG\r\n\x1a\n') || /^RIFF.{4}WEBP$/s.test(start);
}

// the largest size of this shape that fits into the photo
function sizeInShape(width: number, height: number, ratio: number) {
  const fitting = Math.min(largeWidth, width, Math.round(height * ratio));
  return { width: fitting, height: Math.round(fitting / ratio) };
}

async function orBroken<T>(work: Promise<T>) {
  try {
    return await work;
  } catch {
    throw new PhotoRejected('broken');
  }
}
