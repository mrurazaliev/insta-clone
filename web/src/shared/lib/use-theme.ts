'use client';

import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { setTheme } from '@/shared/store/preferences-slice';
import { saveCookie } from './cookies';
import type { Theme } from './theme';

export function useTheme() {
  const theme = useAppSelector((state) => state.preferences.theme);
  const dispatch = useAppDispatch();

  const choose = (next: Theme) => {
    saveCookie('theme', next);
    // the colours are plain CSS that reads this attribute
    document.documentElement.dataset.theme = next;
    dispatch(setTheme(next));
  };

  return [theme, choose] as const;
}
