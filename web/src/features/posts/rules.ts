// width to height; the server has the same shapes in backend/src/lib/recreatePhoto.ts
export const ratios = { square: 1, portrait: 4 / 5, landscape: 1.91 };
export type Shape = keyof typeof ratios;

export const maxCaption = 2200;

// The same rule as in backend/src/validation/post.schema.ts: the edges are cleaned, then the characters are counted.
// The character with code 0 cannot be saved, and nobody sees it.
export const cleanCaption = (text: string) => text.replaceAll('\0', '').replaceAll('\r\n', '\n').trim();

export const captionLength = (text: string) => [...cleanCaption(text)].length;

export const isTooLong = (text: string) => captionLength(text) > maxCaption;
