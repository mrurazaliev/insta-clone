import { describe, expect, it } from 'vitest';
import { captionLength, cleanCaption, isTooLong } from '@/features/posts/rules';

describe('[005-AC17] characters of a caption are counted as Unicode characters', () => {
  it.each([
    ['', 0],
    ['привет', 6],
    ['a\nb', 3],
    // the browser and the system can write a line break in two ways, it is still one
    ['a\r\nb', 3],
    ['🙂', 1],
    // a family is several emoji put together
    ['👨‍👩‍👧', 5],
    ['  spaces at the edges do not count \n\n', 32],
  ])('%j', (text, length) => {
    expect(captionLength(text)).toBe(length);
  });
});

it('[005-AC90] the edges are cleaned, line breaks inside stay', () => {
  expect(cleanCaption(' \n first\r\n\r\n  second \n\n')).toBe('first\n\n  second');
  expect(cleanCaption(' \n ')).toBe('');
});

it('[005-AC18] 2200 characters are fine, one more is too many', () => {
  expect(isTooLong('🙂'.repeat(2200))).toBe(false);
  expect(isTooLong(` ${'a'.repeat(2200)}\n`)).toBe(false);
  expect(isTooLong('a'.repeat(2201))).toBe(true);
});
