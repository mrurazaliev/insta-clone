'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import type { sections } from './sections';

export function NavLink({ section }: { section: (typeof sections)[number] }) {
  const t = useT();
  const active = usePathname() === section.href;
  const Icon = section.icon;

  return (
    <Link
      href={section.href}
      // fetched in advance, so the menu keeps working when the internet drops
      prefetch
      aria-current={active ? 'page' : undefined}
      className={cn('flex items-center gap-4 rounded-lg p-3', active && 'font-bold')}
    >
      <Icon aria-hidden className="size-6" />
      <span>{t(section.label)}</span>
    </Link>
  );
}
