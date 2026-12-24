import { useRef, useState } from 'react';
import { useLogoutMutation, useUpdateAccountMutation, useWakeMutation } from '@/shared/api/account-api';
import { errorData } from '@/shared/api/api-error';
import type { Locale, TextKey } from '@/shared/lib/i18n';
import { useLocale } from '@/shared/lib/i18n/use-t';
import { openPage } from '@/shared/lib/open-page';
import type { Theme } from '@/shared/lib/theme';
import { useTheme } from '@/shared/lib/use-theme';
import { useWaking } from '@/shared/lib/use-waking';
import { useSavedChoice } from './use-saved-choice';

// What the "More" menu can do. Its look is in more-menu.tsx.
export function useMoreMenu() {
  const [locale, setLocale] = useLocale();
  const [theme, setTheme] = useTheme();
  const [updateAccount] = useUpdateAccountMutation();
  const [wakeForLocale, localeWait] = useWakeMutation();
  const [wakeForTheme, themeWait] = useWakeMutation();
  const [wakeForLogout] = useWakeMutation();
  const [logout] = useLogoutMutation();
  const [isLeaving, setIsLeaving] = useState(false);
  // done when every choice made so far is saved or refused
  const saving = useRef<Promise<unknown>>(null);
  const waking = useWaking(localeWait.isLoading || themeWait.isLoading || isLeaving);
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<TextKey>();

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setProblem(undefined);
  };

  // a failed action is said inside the menu, which opens again if it was closed
  const fail = (error: unknown, text: TextKey) => {
    setProblem(errorData(error).code === 'connection_lost' ? 'error.connectionLost' : text);
    setOpen(true);
  };

  const saveLocale = useSavedChoice({
    value: locale,
    show: setLocale,
    wake: wakeForLocale,
    save: (next) => updateAccount({ locale: next }),
    onFail: (error) => fail(error, 'error.save'),
  });
  const saveTheme = useSavedChoice({
    value: theme,
    show: setTheme,
    wake: wakeForTheme,
    save: (next) => updateAccount({ theme: next }),
    onFail: (error) => fail(error, 'error.save'),
  });

  const chooseLocale = (next: Locale) => {
    setProblem(undefined);
    saving.current = Promise.all([saving.current, saveLocale(next)]);
  };

  const chooseTheme = (next: Theme) => {
    setProblem(undefined);
    saving.current = Promise.all([saving.current, saveTheme(next)]);
  };

  const leave = async () => {
    // it can wait for a sleeping server: a second press must not log out twice
    if (isLeaving) return;
    setIsLeaving(true);
    setProblem(undefined);
    let { error } = await wakeForLogout();
    if (!error) {
      // without the session the choices could not be saved
      await saving.current;
      ({ error } = await logout());
    }
    // a session that already ended is left just as well (002-AC66)
    if (!error || errorData(error).code === 'login_required') return openPage('/login');
    setIsLeaving(false);
    fail(error, 'error.logout');
  };

  return { open, onOpenChange, problem, waking, locale, chooseLocale, theme, chooseTheme, leave };
}
