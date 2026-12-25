import { describe, expect, it } from 'vitest';
import { emptyDraft, reduceDraft, type Draft, type Photo } from '@/features/posts/create/draft';

const photo = (id: string): Photo => ({ id, name: `${id}.jpg`, file: new File([], `${id}.jpg`), preview: `blob:${id}`, width: 400, height: 300 });
const photos = (count: number, name = 'p') => Array.from({ length: count }, (_, i) => photo(`${name}${i + 1}`));
const add = (draft: Draft, added: Photo[]) => reduceDraft(draft, { type: 'added', photos: added, problems: [] });
const ids = (draft: Draft) => draft.photos.map(({ id }) => id);

describe('[005-AC7] no more than 30 photos', () => {
  it('28 and 5 more give the first 30', () => {
    const draft = add(add(emptyDraft, photos(28)), photos(5, 'new'));

    expect(ids(draft)).toEqual([...photos(28), ...photos(2, 'new')].map(({ id }) => id));
    expect(draft.tooMany).toBe(true);
  });

  it('exactly 30 are fine, and the message goes with the next choice', () => {
    const full = add(emptyDraft, photos(30));
    expect([full.photos.length, full.tooMany]).toEqual([30, false]);

    const over = add(full, photos(1, 'new'));
    expect([over.photos.length, over.tooMany]).toEqual([30, true]);
    expect(reduceDraft(over, { type: 'removed', id: 'p1' }).tooMany).toBe(false);
  });
});

describe('[005-AC8] a removed photo', () => {
  it('leaves the others in their order, and the one after it is selected', () => {
    const draft = add(emptyDraft, photos(4));
    expect([draft.step, draft.selected]).toEqual(['arrange', 'p1']);

    const without = reduceDraft({ ...draft, selected: 'p2' }, { type: 'removed', id: 'p2' });

    expect(ids(without)).toEqual(['p1', 'p3', 'p4']);
    expect(without.selected).toBe('p3');
    expect(reduceDraft({ ...without, selected: 'p4' }, { type: 'removed', id: 'p4' }).selected).toBe('p3');
  });

  it('when it was the last one, the choice of files is back', () => {
    const draft = reduceDraft(add(emptyDraft, photos(1)), { type: 'removed', id: 'p1' });

    expect(draft).toEqual(emptyDraft);
  });
});

it('[005-AC6] files that do not suit leave the window at the choice of files', () => {
  const problems = [{ file: 'a.gif', reason: 'type' as const }];

  expect(reduceDraft(emptyDraft, { type: 'added', photos: [], problems })).toEqual({ ...emptyDraft, problems });
});
