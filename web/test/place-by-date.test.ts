import { expect, it } from 'vitest';
import { placeByDate } from '@/features/archive/place-by-date';

const post = (id: string, createdAt: string) => ({ id, createdAt });

it('[016-AC27] a restored publication takes its place by the old date', () => {
  const pages = [{ posts: [post('new', '2026-12-26T12:00:00.000Z'), post('older', '2026-12-26T08:00:00.000Z')], next: null }];

  placeByDate(pages, post('kept', '2026-12-26T10:00:00.000Z'));

  expect(pages[0]!.posts.map(({ id }) => id)).toEqual(['new', 'kept', 'older']);
});

it('[016-AC27] if that place is not loaded yet, the publication is not put first', () => {
  const pages = [{ posts: [post('new', '2026-12-26T12:00:00.000Z')], next: 'later' }];

  placeByDate(pages, post('kept', '2026-12-26T08:00:00.000Z'));

  expect(pages[0]!.posts.map(({ id }) => id)).toEqual(['new']);
});

it('[016-AC27] at the end of the loaded list it is added only when there is no next part', () => {
  const pages = [{ posts: [post('new', '2026-12-26T12:00:00.000Z')], next: null }];

  placeByDate(pages, post('kept', '2026-12-26T08:00:00.000Z'));

  expect(pages[0]!.posts.map(({ id }) => id)).toEqual(['new', 'kept']);
});
