'use client';

import { Bookmark, Grid3x3, Repeat2 } from 'lucide-react';
import Link from 'next/link';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';

export type ProfileTab = 'posts' | 'reposts' | 'saved';

type Props = { username: string; mine: boolean; open: ProfileTab };

// The grids of a profile; the saved are only in one's own. Each has an address of its own, so «Back» returns to the one that was open.
export function ProfileTabs({ username, mine, open }: Props) {
  const t = useT();
  const tabs = [
    { tab: 'posts', href: `/${username}`, label: t('repost.posts'), Icon: Grid3x3 },
    { tab: 'reposts', href: `/${username}/reposts`, label: t('repost.tab'), Icon: Repeat2 },
    ...(mine ? [{ tab: 'saved', href: `/${username}/saved`, label: t('saved.tab'), Icon: Bookmark }] : []),
  ];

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
            'group -mb-px flex flex-1 justify-center text-muted-foreground hover:text-foreground',
            tab === open && 'text-foreground',
          )}
        >
          {/* the line is short, as wide as this box */}
          <span className="flex w-16 justify-center border-b-2 border-transparent py-3 group-aria-[current=page]:border-foreground">
            <Icon aria-hidden className="size-6" />
          </span>
        </Link>
      ))}
    </div>
  );
}
