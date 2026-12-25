import type { Locator } from '@playwright/test';
import { blue, green, red, yellow } from './pictures';

// the colour that is really seen at this place, shares of the width and the height
export async function colourAt(place: Locator, x: number, y: number) {
  const shot = (await place.screenshot()).toString('base64');
  const [r, g, b] = await place.page().evaluate(
    async ([data, left, top]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [image.width, image.height];
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      return context.getImageData(Math.floor(image.width * left), Math.floor(image.height * top), 1, 1).data;
    },
    [shot, x, y] as const,
  );
  const near = (colour: readonly number[]) => Math.abs(colour[0]! - r!) + Math.abs(colour[1]! - g!) + Math.abs(colour[2]! - b!) < 60;
  const known = { red, green, blue, yellow, 'pure red': [255, 0, 0], 'pure blue': [0, 0, 255] };
  return Object.entries(known).find(([, colour]) => near(colour))?.[0] ?? `${r},${g},${b}`;
}

export const edges = async (place: Locator) => [await colourAt(place, 0.05, 0.5), await colourAt(place, 0.95, 0.5)];
