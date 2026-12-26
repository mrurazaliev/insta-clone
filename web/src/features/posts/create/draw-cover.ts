import { drawJpeg, openImage } from '@/shared/lib/photo-file';
import { ratios, type Shape } from '@/shared/lib/photo-shapes';

// the server keeps photos up to this width
const maxWidth = 1080;

// The first frame of a video in the shape of the post: whole, with black sides.
export async function drawCover(frame: Blob, shape: Shape) {
  const ratio = ratios[shape];
  const image = await openImage(frame);
  const width = Math.round(Math.min(maxWidth, Math.max(image.naturalWidth, image.naturalHeight * ratio)));
  const height = Math.round(width / ratio);
  const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
  const [w, h] = [image.naturalWidth * scale, image.naturalHeight * scale];

  return drawJpeg(width, height, (canvas) => {
    canvas.fillStyle = '#000';
    canvas.fillRect(0, 0, width, height);
    canvas.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  });
}
