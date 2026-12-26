import { describe, expect, it } from 'vitest';
import { centred } from '@/shared/lib/crop';
import { plain } from '@/shared/lib/photo-look';
import { emptyDraft, reduceDraft, stepFrom, type Draft, type Photo } from '@/features/posts/create/draft';

const photo = (id: string): Photo => ({ id, name: `${id}.jpg`, file: new File([], `${id}.jpg`), preview: `blob:${id}`, width: 400, height: 300, crop: centred, look: plain, alt: '' });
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

const moved = { zoom: 2, x: 0.4, y: 0.6 };
const crops = (draft: Draft) => draft.photos.map(({ crop }) => crop);
const arranged = (count: number) => reduceDraft(add(emptyDraft, photos(count)), { type: 'cropped', id: 'p2', crop: moved });

it('[005-AC10] moving and zooming change only this photo', () => {
  expect(crops(arranged(3))).toEqual([centred, moved, centred]);
});

it('[005-AC9] a new shape is for all photos and puts each one in the centre without zoom', () => {
  const draft = reduceDraft(arranged(3), { type: 'shaped', shape: 'portrait' });

  expect(draft.shape).toBe('portrait');
  expect(crops(draft)).toEqual([centred, centred, centred]);
});

it('[005-AC88] the first photos get the shape 1:1, also after all were removed', () => {
  expect(add(emptyDraft, photos(2)).shape).toBe('square');

  const portrait = reduceDraft(add(emptyDraft, photos(1)), { type: 'shaped', shape: 'portrait' });
  // more photos keep the chosen shape
  expect(add(portrait, photos(1, 'new')).shape).toBe('portrait');
  expect(add(reduceDraft(portrait, { type: 'removed', id: 'p1' }), photos(1)).shape).toBe('square');
});

describe('[005-AC12] a new order keeps the crop of each photo', () => {
  it.each([
    [0, ['p2', 'p1', 'p3', 'p4']],
    [2, ['p1', 'p3', 'p2', 'p4']],
    [3, ['p1', 'p3', 'p4', 'p2']],
    // before the first and after the last there is no place
    [-1, ['p1', 'p2', 'p3', 'p4']],
    [4, ['p1', 'p2', 'p3', 'p4']],
  ])('the second photo goes to %i', (to, order) => {
    const draft = reduceDraft(arranged(4), { type: 'moved', id: 'p2', to });

    expect(ids(draft)).toEqual(order);
    expect(draft.photos.find(({ id }) => id === 'p2')!.crop).toEqual(moved);
  });
});

it('[005-AC14] going back and forward changes nothing but the step', () => {
  const draft = arranged(3);
  const back = reduceDraft(draft, { type: 'wentTo', step: 'choose' });

  expect(back).toEqual({ ...draft, step: 'choose' });
  expect(reduceDraft(back, { type: 'wentTo', step: 'arrange' })).toEqual(draft);
});

it('[005-AC14] the caption stays on every step, also when all photos were removed', () => {
  const written = reduceDraft(add(emptyDraft, photos(1)), { type: 'wrote', caption: 'a quiet evening' });

  expect(reduceDraft(written, { type: 'wentTo', step: 'arrange' }).caption).toBe('a quiet evening');
  expect(reduceDraft(written, { type: 'removed', id: 'p1' })).toEqual({ ...emptyDraft, caption: 'a quiet evening' });
});

describe('[018-AC9] what is written about a photo', () => {
  it('stays with it when the photos are moved, removed and shaped', () => {
    let draft = add(emptyDraft, photos(3));
    draft = reduceDraft(draft, { type: 'described', id: 'p1', alt: 'a cat' });
    draft = reduceDraft(draft, { type: 'moved', id: 'p1', to: 2 });
    draft = reduceDraft(draft, { type: 'removed', id: 'p2' });
    draft = reduceDraft(draft, { type: 'shaped', shape: 'portrait' });
    expect(draft.photos.map(({ id, alt }) => [id, alt])).toEqual([['p3', ''], ['p1', 'a cat']]);
  });
});

describe('[018-AC18] the look of a photo', () => {
  const warm = { ...plain, filter: 'warm' as const, brightness: 20 };

  it('is its own and stays when the photos are moved, shaped, cropped and removed', () => {
    let draft = reduceDraft(add(emptyDraft, photos(3)), { type: 'looked', id: 'p1', look: warm });
    draft = reduceDraft(draft, { type: 'moved', id: 'p1', to: 2 });
    draft = reduceDraft(draft, { type: 'removed', id: 'p2' });
    draft = reduceDraft(draft, { type: 'shaped', shape: 'portrait' });
    draft = reduceDraft(draft, { type: 'cropped', id: 'p1', crop: moved });
    expect(draft.photos.map(({ id, look }) => [id, look])).toEqual([['p3', plain], ['p1', warm]]);
  });

  it('is chosen between the order and the caption', () => {
    const draft = add(emptyDraft, photos(1));
    expect(stepFrom(draft, 1)).toBe('look');
    expect(stepFrom({ ...draft, step: 'look' }, 1)).toBe('caption');
    expect(stepFrom({ ...draft, step: 'caption' }, -1)).toBe('look');
  });

  const video = { cover: new Blob(), losesSound: false };

  it('is not asked about when there are only videos', () => {
    const draft = add(emptyDraft, photos(2).map((photo) => ({ ...photo, video })));
    expect(stepFrom(draft, 1)).toBe('caption');
    expect(stepFrom({ ...draft, step: 'caption' }, -1)).toBe('arrange');
  });

  it('begins with a photo when a video is selected', () => {
    const [first, second] = photos(2);
    const draft = add(emptyDraft, [{ ...first!, video }, second!]);
    expect(draft.selected).toBe('p1');
    expect(reduceDraft(draft, { type: 'wentTo', step: 'look' }).selected).toBe('p2');
  });
});
