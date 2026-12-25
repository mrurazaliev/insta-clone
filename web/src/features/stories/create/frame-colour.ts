import { loadImage } from '@/shared/lib/photo-file';

// enough to know the colour of a picture
const side = 64;

// The colour of the empty place around a picture: the average of its pixels (plan 010, D9).
export async function frameColour(picture: string) {
  const image = await loadImage(picture);
  const canvas = document.createElement('canvas');
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext('2d')!;
  context.drawImage(image, 0, 0, side, side);
  return averageColour(context.getImageData(0, 0, side, side).data);
}

// `pixels` are red, green, blue and opacity of each pixel, one after another
export function averageColour(pixels: ArrayLike<number>) {
  const sums = [0, 0, 0];
  for (let i = 0; i < pixels.length; i += 4) {
    for (let part = 0; part < 3; part++) sums[part]! += pixels[i + part]!;
  }
  const count = pixels.length / 4;
  return `#${sums.map((sum) => Math.round(sum / count).toString(16).padStart(2, '0')).join('')}`;
}
