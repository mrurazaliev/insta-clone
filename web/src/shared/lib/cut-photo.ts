import { visiblePart, type Crop } from './crop';
import { applyLook, plain, type Look } from './photo-look';
import { drawJpeg, openImage } from './photo-file';
import { ratios, type Shape } from './photo-shapes';

const maxWidth = 1080;

type Photo = { file: File; width: number; height: number; crop: Crop; look?: Look };

// The part of the photo that is in the frame, as a file to send.
export async function cutPhoto(photo: Photo, shape: Shape) {
  const ratio = ratios[shape];
  const part = visiblePart(photo, ratio, photo.crop);
  const width = Math.max(1, Math.min(maxWidth, Math.round(part.width)));
  const height = Math.max(1, Math.round(width / ratio));

  const image = await openImage(photo.file);
  return drawJpeg(width, height, (canvas) => {
    canvas.drawImage(image, part.x, part.y, part.width, part.height, 0, 0, width, height);
    applyLook(canvas, photo.look ?? plain);
  });
}
