type Size = { width: number; height: number };

// Which part of a photo is in the frame: how much it is zoomed and where the centre of the frame stands, in shares of the photo.
export type Crop = { zoom: number; x: number; y: number };

export const centred: Crop = { zoom: 1, x: 0.5, y: 0.5 };
export const maxZoom = 3;

const between = (min: number, value: number, max: number) => Math.min(Math.max(value, min), max);

// The part of the photo in the frame, in pixels of the photo. The window and the cutting both use it,
// so the author gets what they saw (ADR-0012).
export function visiblePart(photo: Size, ratio: number, { zoom, x, y }: Crop) {
  const width = Math.min(photo.width, photo.height * ratio) / zoom;
  const height = width / ratio;
  return { x: x * photo.width - width / 2, y: y * photo.height - height / 2, width, height };
}

// The nearest crop that leaves no empty place in the frame.
export function keepInFrame(photo: Size, ratio: number, crop: Crop): Crop {
  const zoom = between(1, crop.zoom, maxZoom);
  const part = visiblePart(photo, ratio, { ...crop, zoom });
  const [halfWidth, halfHeight] = [part.width / photo.width / 2, part.height / photo.height / 2];

  return { zoom, x: between(halfWidth, crop.x, 1 - halfWidth), y: between(halfHeight, crop.y, 1 - halfHeight) };
}

// Moves the photo to the right and down, in shares of the frame.
export function move(photo: Size, ratio: number, crop: Crop, right: number, down: number) {
  const part = visiblePart(photo, ratio, crop);
  const x = crop.x - (right * part.width) / photo.width;
  const y = crop.y - (down * part.height) / photo.height;
  return keepInFrame(photo, ratio, { ...crop, x, y });
}
