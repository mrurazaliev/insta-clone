import { en, type TextKey } from './en';
import { ru } from './ru';

export type { TextKey };

export const locales = ['en', 'ru'] as const;
export type Locale = (typeof locales)[number];

export const dictionaries: Record<Locale, Record<TextKey, string>> = { en, ru };
