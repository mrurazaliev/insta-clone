import { describe, expect, it } from 'vitest';
import { safeNext } from '../src/features/auth/next-path';

describe('[002-AC4] after login only a page of this site is opened', () => {
  it.each([
    'https://evil.test/reels',
    '//evil.test',
    '/\\evil.test',
    '\\\\evil.test',
    '/\t/evil.test',
    '/.//evil.test',
    '/..//evil.test',
    'javascript:alert(1)',
    'data:text/html,hi',
    'http://[bad',
    '',
    undefined,
  ])('%j opens Home', (next) => {
    expect(safeNext(next)).toBe('/');
  });

  it.each(['/reels', '/search?q=anna', '/profile#posts'])('keeps %s', (next) => {
    expect(safeNext(next)).toBe(next);
  });
});
