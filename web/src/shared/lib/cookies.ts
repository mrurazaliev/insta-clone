import { locales, type Locale } from './i18n';

const year = 60 * 60 * 24 * 365;

// anything else in the cookie means the default
export function parseLocale(value: string | undefined): Locale {
  return locales.find((locale) => locale === value) ?? 'en';
}

export function saveCookie(name: 'locale' | 'theme', value: string) {
  document.cookie = `${name}=${value}; Path=/; Max-Age=${year}; SameSite=Lax`;
}
