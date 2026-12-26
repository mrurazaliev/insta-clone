import { en, type TextKey } from './en';
import { ru } from './ru';

export type { TextKey };

export const locales = ['en', 'ru'] as const;
export type Locale = (typeof locales)[number];

// "{n} of {total}" with the values in their places
export function fill(text: string, values: Record<string, unknown> = {}) {
  return text.replace(/\{(\w+)\}/g, (_, name) => String(values[name]));
}

// A word with its number, from its forms: "post|posts", «публикация|публикации|публикаций».
export function pluralOf(locale: Locale, forms: string, n: number) {
  const all = forms.split('|');
  const place = ['one', 'few'].indexOf(new Intl.PluralRules(locale).select(n));
  return all[place] ?? all.at(-1)!;
}

export const dictionaries: Record<Locale, Record<TextKey, string>> = { en, ru };
