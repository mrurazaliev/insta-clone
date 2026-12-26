'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { groups } from '../parts';

// The list of what can be set and the open part beside it. A phone shows one of them: the list has the address /settings,
// where a wide screen shows the first part.
export function SettingsFrame({ children }: { children: React.ReactNode }) {
  const t = useT();
  const titleId = useId();
  const path = usePathname();
  const isList = path === '/settings';
  const open = isList ? '/settings/profile' : path;

  return (
    <div className="flex min-h-full">
      <nav
        aria-labelledby={titleId}
        className={cn('w-full shrink-0 flex-col gap-6 px-4 py-6 md:sticky md:top-0 md:flex md:h-dvh md:w-72 md:overflow-y-auto md:border-r lg:w-80', isList ? 'flex' : 'hidden')}
      >
        <h2 id={titleId} className="px-3 text-xl font-semibold">
          {t('settings.title')}
        </h2>
        {groups.map(({ label, parts }) => (
          <div key={label} className="flex flex-col gap-1">
            <h3 className="px-3 pb-1 text-xs font-semibold text-muted-foreground">{t(label)}</h3>
            {parts.map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={href === open ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-lg p-3 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
                  href === open && 'md:bg-muted',
                )}
              >
                <Icon aria-hidden className="size-6 shrink-0" strokeWidth={1.5} />
                {t(label)}
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <div className={cn('min-w-0 flex-1', isList && 'max-md:hidden')}>
        <Link
          href="/settings"
          className="m-2 inline-flex h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring md:hidden"
        >
          <ArrowLeft aria-hidden className="size-5" />
          {t('settings.title')}
        </Link>
        {children}
      </div>
    </div>
  );
}
