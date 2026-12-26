'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import type { sections } from './sections';

type Props = { section: (typeof sections)[number]; count?: React.ReactNode; className?: string };

export function NavLink({ section, count, className }: Props) {
  const t = useT();
  const active = usePathname() === section.href;
  const Icon = section.icon;
  const name = t(section.label);

  return (
    <Link
      href={section.href}
      // fetched in advance, so the menu keeps working when the internet drops
      prefetch
      title={name}
      aria-current={active ? 'page' : undefined}
      className={cn('relative flex items-center justify-center gap-4 rounded-lg p-3 whitespace-nowrap outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring md:justify-start', className)}
    >
      <Icon aria-hidden className="size-6 shrink-0" strokeWidth={active ? 2.75 : 2} />
      {/* while the menu is closed, the name is read by screen readers, but not drawn */}
      <span className={cn('sr-only menu-open:not-sr-only', active && 'font-bold')}>{name}</span>
      {count}
    </Link>
  );
}
