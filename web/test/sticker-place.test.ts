import { describe, expect, it } from 'vitest';
import { emptyDraft, reduceDraft, type Draft } from '@/features/stories/create/draft';
import { freePlace, keepInside } from '@/features/stories/create/sticker-place';

const size = { width: 40, height: 6 };
const mention = (draft: Draft, username: string) => reduceDraft(draft, { type: 'mentioned', username });
const people = Array.from({ length: 10 }, (_, i) => `person.${i}`);

describe('[010-AC20] the place never lets a sticker out of the frame', () => {
  it.each([
    ['inside it stays where it was put', { x: 50, y: 60 }, { x: 50, y: 60 }],
    ['the left upper corner', { x: -30, y: 0 }, { x: 20, y: 3 }],
    ['the right lower corner', { x: 100, y: 400 }, { x: 80, y: 97 }],
    ['one side only', { x: 81, y: 50 }, { x: 80, y: 50 }],
  ])('%s', (_, place, expected) => {
    expect(keepInside(place, size)).toEqual(expected);
  });

  it('a sticker as wide as the frame stays in the middle', () => {
    expect(keepInside({ x: 10, y: 50 }, { width: 100, height: 6 })).toEqual({ x: 50, y: 50 });
  });
});

describe('[010-AC19] a new sticker', () => {
  it('the first one stands in the middle', () => {
    expect(mention(emptyDraft, 'anna').mentions).toEqual([{ username: 'anna', x: 50, y: 50 }]);
  });

  it('never covers another one, wherever they were moved', () => {
    const places = people.reduce<{ x: number; y: number }[]>((taken) => [...taken, freePlace(taken)], []);
    expect(new Set(places.map(({ y }) => y)).size).toBe(10);

    // each stands between two free places
    const moved = [46, 54, 62, 70, 78, 86, 38, 30, 22].map((y) => ({ x: 20, y }));
    const { y } = freePlace(moved);
    expect(moved.every((place) => Math.abs(place.y - y) >= 4)).toBe(true);
  });
});

it('[010-AC20] only the sticker that is moved changes its place', () => {
  const draft = mention(mention(emptyDraft, 'anna'), 'boris');

  const { mentions } = reduceDraft(draft, { type: 'moved', username: 'anna', place: { x: 10, y: 20 } });

  expect(mentions).toEqual([{ username: 'anna', x: 10, y: 20 }, draft.mentions[1]]);
});

it('[010-AC21] the others stay where they were', () => {
  const draft = ['anna', 'boris', 'clara'].reduce(mention, emptyDraft);

  const { mentions } = reduceDraft(draft, { type: 'unmentioned', username: 'boris' });

  expect(mentions).toEqual([draft.mentions[0], draft.mentions[2]]);
});

it('[010-AC22] the 11th person and the same one again are not added', () => {
  const full = people.reduce(mention, emptyDraft);
  expect(full.mentions).toHaveLength(10);

  expect(mention(full, 'one.more')).toEqual(full);
  const one = mention(emptyDraft, 'anna');
  expect(mention(one, 'anna')).toEqual(one);
});
