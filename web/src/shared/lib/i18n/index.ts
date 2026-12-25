import { en, type TextKey } from './en';
import { ru } from './ru';

export type { TextKey };

export const locales = ['en', 'ru'] as const;
export type Locale = (typeof locales)[number];

// "{n} of {total}" with the values in their places
export function fill(text: string, values: Record<string, unknown> = {}) {
  return text.replace(/\{(\w+)\}/g, (_, name) => String(values[name]));
}

export const dictionaries: Record<Locale, Record<TextKey, string>> = { en, ru };
