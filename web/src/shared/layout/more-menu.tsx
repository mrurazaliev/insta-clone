'use client';

import { Bookmark, ChevronLeft, Heart, Languages, Menu, MessageCircleWarning, Moon, Settings, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { AccountsWindow } from '@/features/accounts/components/accounts-window';
import { ProblemDialog } from '@/features/problems/components/problem-dialog';
import { useGetAccountQuery } from '@/shared/api/account-api';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu';
import { LanguageOptions } from '@/shared/ui/language-options';
import { ThemeOptions } from '@/shared/ui/theme-options';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useMoreMenu } from './use-more-menu';

type Page = 'appearance' | 'language';
type MenuWindow = 'problem' | 'accounts';

const pages = [
  { id: 'appearance', icon: Moon, label: 'menu.appearance' },
  { id: 'language', icon: Languages, label: 'language.label' },
] as const satisfies { id: Page; icon: LucideIcon; label: string }[];

const row = 'min-h-11 gap-3 rounded-lg p-3 text-base focus:bg-muted';

// The item that had the focus is gone with its page, so the new page gives it to one of its own.
const takeFocus = (element: HTMLElement | null) => element?.focus();

// The list «More»: its rows, or in the same window the choice of the theme or the language.
export function MoreMenu({ className }: { className?: string }) {
  const t = useT();
  const { data, isError } = useGetAccountQuery();
  const { open, onOpenChange, problem, waking, locale, chooseLocale, theme, chooseTheme, leave } = useMoreMenu();
  const [page, setPage] = useState<Page | null>(null);
  // the page that was left with «Back»
  const [left, setLeft] = useState<Page | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  // the window opens after the menu has closed, so the focus returns from it to the button
  const chosen = useRef<MenuWindow>(null);
  const [opened, setOpened] = useState<MenuWindow | null>(null);

  const go = (next: Page | null) => {
    setLeft(page);
    setPage(next);
  };

  return (
    <DropdownMenu
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) return;
        setPage(null);
        setLeft(null);
      }}
    >
      <DropdownMenuTrigger
        ref={button}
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
      <DropdownMenuContent
        collisionPadding={8}
        onCloseAutoFocus={(event) => {
          if (!chosen.current) return;
          event.preventDefault();
          button.current?.focus();
          setOpened(chosen.current);
          chosen.current = null;
        }}
        className="max-h-[min(28rem,calc(100dvh-6rem))] w-66 overflow-x-hidden overflow-y-auto rounded-2xl p-2 [&_[role=menuitemradio]]:min-h-11 [&_[role=menuitemradio]]:rounded-lg [&_[role=menuitemradio]]:p-3 [&_[role=menuitemradio]]:text-base"
      >
        {page ? (
          <>
            <DropdownMenuItem
              ref={takeFocus}
              className={cn(row, 'font-semibold')}
              onSelect={(event) => {
                event.preventDefault();
                go(null);
              }}
            >
              <ChevronLeft aria-hidden className="size-6 shrink-0" />
              {t('menu.back')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {page === 'appearance' ? (
              <ThemeOptions value={theme} onChange={chooseTheme} keepOpen />
            ) : (
              <LanguageOptions value={locale} onChange={chooseLocale} keepOpen />
            )}
          </>
        ) : (
          <>
            {/* unknown while the session cannot be checked (002-AC73) */}
            {data && !isError && (
              <>
                <DropdownMenuItem asChild className={row}>
                  <Link href="/settings" prefetch={false}>
                    <Settings aria-hidden className="size-6 shrink-0" />
                    {t('settings.title')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className={row}>
                  <Link href="/settings/activity" prefetch={false}>
                    <Heart aria-hidden className="size-6 shrink-0" />
                    {t('activity.title')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className={row}>
                  <Link href={`/${data.username}/saved`} prefetch={false}>
                    <Bookmark aria-hidden className="size-6 shrink-0" />
                    {t('saved.tab')}
                  </Link>
                </DropdownMenuItem>
              </>
            )}
            {pages.map(({ id, icon: Icon, label }) => (
              <DropdownMenuItem
                key={id}
                ref={id === left ? takeFocus : undefined}
                className={row}
                onSelect={(event) => {
                  event.preventDefault();
                  go(id);
                }}
              >
                <Icon aria-hidden className="size-6 shrink-0" />
                {t(label)}
              </DropdownMenuItem>
            ))}
            {data && !isError && (
              <DropdownMenuItem
                className={row}
                onSelect={() => {
                  chosen.current = 'problem';
                }}
              >
                <MessageCircleWarning aria-hidden className="size-6 shrink-0" />
                {t('problem.title')}
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            {data && !isError && (
              <DropdownMenuItem
                className={row}
                onSelect={() => {
                  chosen.current = 'accounts';
                }}
              >
                {t('accounts.switch')}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              className={row}
              onSelect={(event) => {
                event.preventDefault();
                void leave();
              }}
            >
              {t('menu.logout')}
            </DropdownMenuItem>
          </>
        )}
        {waking && <WakingMessage className="px-3 py-1.5 text-left text-sm" />}
        {problem && (
          <p role="alert" className="px-3 py-1.5 text-sm text-danger">
            {t(problem)}
          </p>
        )}
      </DropdownMenuContent>
      {opened === 'problem' && <ProblemDialog onClose={() => setOpened(null)} />}
      {opened === 'accounts' && <AccountsWindow onClose={() => setOpened(null)} />}
    </DropdownMenu>
  );
}
