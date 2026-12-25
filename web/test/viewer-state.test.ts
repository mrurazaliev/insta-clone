import { expect, it } from 'vitest';
import type { Story } from '@/features/stories/api';
import { reduceViewer, startViewing, stepOf, type Row, type ViewerState } from '@/features/stories/viewer/viewer-state';

const row: Row = { authors: ['anna', 'boris'], more: false };
const link: Row = { authors: [], more: false };

const story = (id: string): Story => ({ id, kind: 'photo', color: '#102030', createdAt: '2026-12-25T10:00:00.000Z', mentions: [], liked: false, comments: 0 });

const came = (state: ViewerState, author: string, ...ids: string[]) =>
  reduceViewer(state, { type: 'came', author, own: false, stories: ids.map(story) });
const next = (state: ViewerState) => reduceViewer(state, { type: 'next' });
const previous = (state: ViewerState) => reduceViewer(state, { type: 'previous' });
const ask = (state: ViewerState, author: string) => reduceViewer(state, { type: 'ask', author });
// the open Story, or what happens instead of one
const seen = (state: ViewerState, from: Row = row) => {
  const step = stepOf(state, from);
  return step.kind === 'story' ? step.item.story.id : step;
};

it('[010-AC51] the next Story, then the next author of the row, then the end', () => {
  let state = startViewing('anna');
  expect(seen(state)).toEqual({ kind: 'loading' });

  state = came(state, 'anna', 'a1', 'a2');
  expect(seen(state)).toBe('a1');
  state = next(state);
  expect(seen(state)).toBe('a2');
  state = next(state);
  expect(seen(state)).toEqual({ kind: 'ask', author: 'boris' });

  state = ask(state, 'boris');
  expect(seen(state)).toEqual({ kind: 'loading' });
  state = came(state, 'boris', 'b1');
  expect(seen(state)).toBe('b1');
  expect(seen(next(state))).toEqual({ kind: 'end' });
});

it('[010-AC51] after «Your story» comes the first author of the row', () => {
  const state = next(came(startViewing('me'), 'me', 'm1'));

  expect(seen(state)).toEqual({ kind: 'ask', author: 'anna' });
});

it('[010-AC51] when the shown authors have ended, the row is asked for more', () => {
  const state = next(came(startViewing('boris'), 'boris', 'b1'));

  expect(seen(state, { ...row, more: true })).toEqual({ kind: 'row' });
  expect(seen(state, { authors: [...row.authors, 'clara'], more: true })).toEqual({ kind: 'ask', author: 'clara' });
});

it('[010-AC51] [010-AC57] a link has no next author', () => {
  const state = next(came(startViewing('anna'), 'anna', 'a1'));

  expect(seen(state, link)).toEqual({ kind: 'end' });
});

it('[010-AC52] «Previous» leads to the last Story of the author before, the very first one starts again', () => {
  let state = next(next(came(startViewing('anna'), 'anna', 'a1', 'a2')));
  state = came(ask(state, 'boris'), 'boris', 'b1', 'b2');
  expect(seen(state)).toBe('b1');

  state = previous(state);
  expect(seen(state)).toBe('a2');
  state = previous(state);
  expect(seen(state)).toBe('a1');

  const again = previous(state);
  expect(seen(again)).toBe('a1');
  // the bar starts from the beginning
  expect(again.turn).not.toBe(state.turn);
});

it('[010-AC52] one can go back while the next author loads, and then on to them', () => {
  let state = ask(next(came(startViewing('anna'), 'anna', 'a1')), 'boris');

  state = previous(state);
  expect(seen(state)).toBe('a1');
  state = came(state, 'boris', 'b1');
  expect(seen(state)).toBe('a1');
  expect(seen(next(state))).toBe('b1');
});

it('[010-AC52] «Next» pressed twice does not jump over the author who loads', () => {
  const state = next(next(ask(next(came(startViewing('anna'), 'anna', 'a1')), 'boris')));

  expect(seen(came(state, 'boris', 'b1', 'b2'))).toBe('b1');
});

it('[010-AC58] an author without anything to show', () => {
  expect(seen(came(startViewing('anna'), 'anna'), link)).toEqual({ kind: 'unavailable' });
});
