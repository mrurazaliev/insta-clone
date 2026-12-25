// All numbers are % of the frame: across for x and width, down for y and height.
export type Place = { x: number; y: number };
type Size = { width: number; height: number };

export const maxMentions = 10;

// rows for new stickers, from the middle down and then up: as many as there can be mentions
const rows = [50, 58, 66, 74, 82, 90, 42, 34, 26, 18];
const rowHeight = 8;

// `length` is that of the sticker along this side of the frame
const clamp = (centre: number, length: number) => Math.min(Math.max(centre, length / 2), 100 - length / 2);

// The nearest place where the whole sticker is in the frame.
export const keepInside = ({ x, y }: Place, { width, height }: Size): Place => ({ x: clamp(x, width), y: clamp(y, height) });

// A new sticker does not cover another one. One sticker takes at most one row, so there is always a free one.
export function freePlace(taken: Place[]): Place {
  const y = rows.find((row) => taken.every((place) => Math.abs(place.y - row) >= rowHeight / 2)) ?? rows[0]!;
  return { x: 50, y };
}
