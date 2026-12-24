import { useState } from 'react';
import { useLogoutMutation, useUpdateAccountMutation } from '@/shared/api/account-api';
import { errorData } from '@/shared/api/api-error';
import type { Locale, TextKey } from '@/shared/lib/i18n';
import { useLocale } from '@/shared/lib/i18n/use-t';
import { openPage } from '@/shared/lib/open-page';
import type { Theme } from '@/shared/lib/theme';
import { useTheme } from '@/shared/lib/use-theme';
import { useSavedChoice } from './use-saved-choice';

// What the "More" menu can do. Its look is in more-menu.tsx.
export function useMoreMenu() {
  const [locale, setLocale] = useLocale();
  const [theme, setTheme] = useTheme();
  const [updateAccount] = useUpdateAccountMutation();
  const [logout] = useLogoutMutation();
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<TextKey>();

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setProblem(undefined);
  };

  // a failed action is said inside the menu, which opens again if it was closed
  const fail = (text: TextKey) => {
    setProblem(text);
    setOpen(true);
  };

  const saveLocale = useSavedChoice({
    value: locale,
    show: setLocale,
    save: async (next) => !(await updateAccount({ locale: next })).error,
    onFail: () => fail('error.save'),
  });
  const saveTheme = useSavedChoice({
    value: theme,
    show: setTheme,
    save: async (next) => !(await updateAccount({ theme: next })).error,
    onFail: () => fail('error.save'),
  });

  const chooseLocale = (next: Locale) => {
    setProblem(undefined);
    void saveLocale(next);
  };

  const chooseTheme = (next: Theme) => {
    setProblem(undefined);
    void saveTheme(next);
  };

  const leave = async () => {
    setProblem(undefined);
    const { error } = await logout();
    // a session that already ended is left just as well (002-AC66)
    if (!error || errorData(error).code === 'login_required') return openPage('/login');
    fail('error.logout');
  };

  return { open, onOpenChange, problem, locale, chooseLocale, theme, chooseTheme, leave };
}
