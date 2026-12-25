'use client';

import { saveCookie } from '@/shared/lib/cookies';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { setLocale } from '@/shared/store/preferences-slice';
import { dictionaries, fill, type Locale, type TextKey } from '.';

export function useLocale() {
  const locale = useAppSelector((state) => state.preferences.locale);
  const dispatch = useAppDispatch();

  const choose = (next: Locale) => {
    saveCookie('locale', next);
    document.documentElement.lang = next;
    dispatch(setLocale(next));
  };

  return [locale, choose] as const;
}

export function useT() {
  const locale = useAppSelector((state) => state.preferences.locale);
  return (key: TextKey, values?: Record<string, unknown>) => fill(dictionaries[locale][key], values);
}
