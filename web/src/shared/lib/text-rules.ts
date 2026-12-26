// The caption of a post or a comment.
export const maxText = 2200;
// What a photo shows, for those who cannot see it.
export const maxAlt = 500;

// The same rule as in backend/src/validation/text.ts: the edges are cleaned, then the characters are counted.
// The character with code 0 cannot be saved, and nobody sees it.
export const cleanText = (text: string) => text.replaceAll('\0', '').replaceAll('\r\n', '\n').trim();

export const textLength = (text: string) => [...cleanText(text)].length;

export const isTooLong = (text: string, longest = maxText) => textLength(text) > longest;
