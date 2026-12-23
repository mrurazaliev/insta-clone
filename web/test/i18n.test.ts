import { describe, expect, it } from 'vitest';
import { en } from '@/shared/lib/i18n/en';
import { missingTexts } from '@/shared/lib/i18n/missing-texts';
import { ru } from '@/shared/lib/i18n/ru';

describe('[001-AC12] every text has an English and a Russian variant', () => {
  it('names a text that is absent or empty in one of the languages', () => {
    const problems = missingTexts({ en: { a: 'A', b: 'B', c: '' }, ru: { a: 'А', c: 'В', d: 'Г' } });

    expect(problems).toEqual(['ru: b', 'en: c', 'en: d']);
  });

  it('finds nothing missing in the real dictionaries', () => {
    expect(missingTexts({ en, ru })).toEqual([]);
  });
});
