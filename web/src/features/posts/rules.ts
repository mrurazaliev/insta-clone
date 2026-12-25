// width to height; the server has the same shapes in backend/src/lib/recreatePhoto.ts
export const ratios = { square: 1, portrait: 4 / 5, landscape: 1.91 };
export type Shape = keyof typeof ratios;
