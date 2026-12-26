'use client';

import { Menu } from 'lucide-react';
import { useGetAccountQuery } from '@/shared/api/account-api';
import { useT } from '@/shared/lib/i18n/use-t';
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
import { WakingMessage } from '@/shared/ui/waking-message';
import { useMoreMenu } from './use-more-menu';

// The account's name, language, theme and logout.
export function MoreMenu({ className }: { className?: string }) {
  const t = useT();
  const { data, isError } = useGetAccountQuery();
  const { open, onOpenChange, problem, waking, locale, chooseLocale, theme, chooseTheme, leave } = useMoreMenu();

  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger
        aria-label={t('menu.more')}
        title={t('menu.more')}
        className={cn(
          'flex items-center justify-center gap-4 rounded-lg p-3 whitespace-nowrap outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
          className,
        )}
      >
        <Menu aria-hidden className="size-6 shrink-0" />
        <span className="sr-only menu-open:not-sr-only">{t('menu.more')}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56">
        {/* unknown while the session cannot be checked (002-AC73) */}
        {data && !isError && <DropdownMenuLabel className="truncate text-sm font-semibold text-foreground">{data.username}</DropdownMenuLabel>}
        <DropdownMenuLabel>{t('language.label')}</DropdownMenuLabel>
        <LanguageOptions value={locale} onChange={chooseLocale} keepOpen />
        <DropdownMenuLabel>{t('theme.label')}</DropdownMenuLabel>
        <ThemeOptions value={theme} onChange={chooseTheme} keepOpen />
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={(event) => {
            event.preventDefault();
            void leave();
          }}
        >
          {t('menu.logout')}
        </DropdownMenuItem>
        {waking && <WakingMessage className="px-2 py-1.5 text-left text-sm" />}
        {problem && (
          <p role="alert" className="px-2 py-1.5 text-sm text-danger">
            {t(problem)}
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
