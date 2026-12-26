'use client';

import { Grid3x3, Repeat2 } from 'lucide-react';
import Link from 'next/link';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';

export type ProfileTab = 'posts' | 'reposts';

// The two grids of a profile. Each has an address of its own, so «Back» returns to the one that was open.
export function ProfileTabs({ username, open }: { username: string; open: ProfileTab }) {
  const t = useT();
  const tabs = [
    { tab: 'posts', href: `/${username}`, label: t('profile.posts'), Icon: Grid3x3 },
    { tab: 'reposts', href: `/${username}/reposts`, label: t('repost.tab'), Icon: Repeat2 },
  ] as const;

  return (
    <div className="flex border-b">
      {tabs.map(({ tab, href, label, Icon }) => (
        <Link
          key={tab}
          href={href}
          aria-label={label}
          title={label}
          aria-current={tab === open ? 'page' : undefined}
          className={cn(
            '-mb-px flex flex-1 justify-center border-b-2 border-transparent py-3 text-muted-foreground hover:text-foreground',
            tab === open && 'border-foreground text-foreground',
          )}
        >
          <Icon aria-hidden className="size-6" />
        </Link>
      ))}
    </div>
  );
}
