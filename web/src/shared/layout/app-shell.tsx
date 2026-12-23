'use client';

import { useT } from '@/shared/lib/i18n/use-t';
import { NavLink } from './nav-link';
import { sections } from './sections';

export function AppShell({ children }: { children: React.ReactNode }) {
  const t = useT();

  return (
    <div className="flex min-h-dvh">
      <nav aria-label={t('nav.label')} className="flex w-60 flex-col gap-1 border-r p-3">
        {sections.map((section) => (
          <NavLink key={section.id} section={section} />
        ))}
      </nav>
      <main className="flex-1">{children}</main>
    </div>
  );
}
