'use client';

import { Settings } from 'lucide-react';
import Link from 'next/link';
import { useMoreMenu } from '@/shared/layout/use-more-menu';
import { useT } from '@/shared/lib/i18n/use-t';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu';
import { WakingMessage } from '@/shared/ui/waking-message';

// The gear beside my username.
export function ProfileOptions() {
  const t = useT();
  const { open, onOpenChange, problem, waking, leave } = useMoreMenu();

  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger
        aria-label={t('settings.options')}
        title={t('settings.options')}
        className="-my-1 flex size-10 shrink-0 items-center justify-center rounded-lg outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Settings aria-hidden className="size-6" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuItem asChild>
          <Link href="/settings">{t('settings.open')}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/notifications">{t('nav.notifications')}</Link>
        </DropdownMenuItem>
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
