'use client';

import { Menu } from 'lucide-react';
import { useState } from 'react';
import { useGetAccountQuery, useLogoutMutation, useUpdateAccountMutation } from '@/shared/api/account-api';
import { errorData } from '@/shared/api/api-error';
import type { TextKey } from '@/shared/lib/i18n';
import { useLocale, useT } from '@/shared/lib/i18n/use-t';
import { openPage } from '@/shared/lib/open-page';
import { useTheme } from '@/shared/lib/use-theme';
import { cn } from '@/shared/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { LanguageOptions } from '@/shared/ui/language-options';
import { ThemeOptions } from '@/shared/ui/theme-options';
import { useSavedChoice } from './use-saved-choice';

// The account's name, language, theme and logout.
export function MoreMenu({ className }: { className?: string }) {
  const t = useT();
  const [locale, setLocale] = useLocale();
  const [theme, setTheme] = useTheme();
  const { data, isError } = useGetAccountQuery();
  const [updateAccount] = useUpdateAccountMutation();
  const [logout] = useLogoutMutation();
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<TextKey>();

  // a failed action is said inside the menu, which opens again if it was closed
  const fail = (text: TextKey) => {
    setProblem(text);
    setOpen(true);
  };

  const save = async (change: Parameters<typeof updateAccount>[0]) => !(await updateAccount(change)).error;
  const onFail = () => fail('error.save');
  const chooseLocale = useSavedChoice({ value: locale, show: setLocale, save: (next) => save({ locale: next }), onFail });
  const chooseTheme = useSavedChoice({ value: theme, show: setTheme, save: (next) => save({ theme: next }), onFail });

  const leave = async () => {
    setProblem(undefined);
    const { error } = await logout();
    // a session that already ended is left just as well (002-AC66)
    if (!error || errorData(error).code === 'login_required') return openPage('/login');
    fail('error.logout');
  };

  return (
    <DropdownMenu
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setProblem(undefined);
      }}
    >
      <DropdownMenuTrigger
        aria-label={t('menu.more')}
        title={t('menu.more')}
        className={cn(
          'flex items-center justify-center gap-4 rounded-lg p-3 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
          className,
        )}
      >
        <Menu aria-hidden className="size-6 shrink-0" />
        <span className="sr-only xl:not-sr-only">{t('menu.more')}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56">
        {/* unknown while the session cannot be checked (002-AC73) */}
        {data && !isError && <DropdownMenuLabel className="truncate text-sm font-semibold text-foreground">{data.username}</DropdownMenuLabel>}
        <DropdownMenuLabel>{t('language.label')}</DropdownMenuLabel>
        <LanguageOptions
          value={locale}
          onChange={(next) => {
            setProblem(undefined);
            void chooseLocale(next);
          }}
          keepOpen
        />
        <DropdownMenuLabel>{t('theme.label')}</DropdownMenuLabel>
        <ThemeOptions
          value={theme}
          onChange={(next) => {
            setProblem(undefined);
            void chooseTheme(next);
          }}
          keepOpen
        />
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={(event) => {
            event.preventDefault();
            void leave();
          }}
        >
          {t('menu.logout')}
        </DropdownMenuItem>
        {problem && (
          <p role="alert" className="px-2 py-1.5 text-sm text-danger">
            {t(problem)}
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
