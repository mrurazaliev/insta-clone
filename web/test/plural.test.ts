import { expect, it } from 'vitest';
import { pluralOf } from '@/shared/lib/i18n';

it('[026-AC2] a word takes the form of its number', () => {
  const ru = (n: number) => pluralOf('ru', 'публикация|публикации|публикаций', n);
  expect([1, 21, 2, 4, 22, 0, 5, 11, 12, 100].map(ru)).toEqual([
    ...['публикация', 'публикация'],
    ...['публикации', 'публикации', 'публикации'],
    ...['публикаций', 'публикаций', 'публикаций', 'публикаций', 'публикаций'],
  ]);
  expect([0, 1, 2, 21].map((n) => pluralOf('en', 'post|posts', n))).toEqual(['posts', 'post', 'posts', 'posts']);
});
