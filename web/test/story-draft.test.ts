import { describe, expect, it } from 'vitest';
import { emptyDraft, reduceDraft, type ChosenFile, type Draft } from '@/features/stories/create/draft';
import { averageColour } from '@/features/stories/create/frame-colour';

const chosen = (name: string): ChosenFile => ({ file: new File([], name), preview: `blob:${name}`, width: 90, height: 160, color: '#102030' });
const take = (draft: Draft, name: string, several = false) => reduceDraft(draft, { type: 'chosen', chosen: chosen(name), several });
const mentions = [{ username: 'anna', x: 20, y: 30 }, { username: 'boris', x: 80, y: 90 }];

it('[010-AC15] another file takes the place of the first one, mentions stay where they were', () => {
  const draft = take({ ...take(emptyDraft, 'a.png'), mentions }, 'b.png');

  expect(draft.chosen!.file.name).toBe('b.png');
  expect(draft.mentions).toEqual(mentions);
});

it('[010-AC11] a file that does not suit changes only the message, and the next choice takes it away', () => {
  const before = { ...take(emptyDraft, 'a.png'), mentions };
  const problem = { file: 'b.gif', reason: 'type' as const };

  const after = reduceDraft(before, { type: 'refused', problem, several: false });

  expect(after).toEqual({ ...before, problem });
  expect(take(after, 'c.png').problem).toBeUndefined();
});

it('[010-AC12] several files at once are said until the next choice', () => {
  const draft = take(emptyDraft, 'a.png', true);

  expect(draft.several).toBe(true);
  expect(take(draft, 'b.png').several).toBe(false);
});

describe('[010-AC10] the colour of the frame is the average of the picture', () => {
  it.each([
    ['one colour', [[16, 32, 48]], '#102030'],
    ['two halves', [[220, 40, 40], [40, 160, 60]], '#826432'],
    ['black', [[0, 0, 0]], '#000000'],
    ['white and black', [[255, 255, 255], [0, 0, 0]], '#808080'],
  ])('%s', (_, pixels, colour) => {
    expect(averageColour(pixels.flatMap((pixel) => [...pixel, 255]))).toBe(colour);
  });
});
