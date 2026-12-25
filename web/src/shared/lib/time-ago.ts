import { dictionaries, fill, type Locale } from './i18n';

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

// "just now", "5m", "3h", "6d", and from a week on the date (spec 005, "Time of a post"), for Stories and comments too.
export function timeAgo(createdAt: Date, now: Date, locale: Locale) {
  const texts = dictionaries[locale];
  const age = now.getTime() - createdAt.getTime();

  if (age < minute) return texts['time.now'];
  if (age < hour) return fill(texts['time.minutes'], { n: Math.floor(age / minute) });
  if (age < day) return fill(texts['time.hours'], { n: Math.floor(age / hour) });
  if (age < 7 * day) return fill(texts['time.days'], { n: Math.floor(age / day) });

  const year = createdAt.getFullYear() === now.getFullYear() ? undefined : 'numeric';
  return createdAt.toLocaleDateString(locale, { day: 'numeric', month: 'long', year });
}
