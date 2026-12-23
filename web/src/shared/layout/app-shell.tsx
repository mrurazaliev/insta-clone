'use client';

import { useT } from '@/shared/lib/i18n/use-t';
import { LanguageSwitcher } from '@/shared/ui/language-switcher';
import { ThemeSwitcher } from '@/shared/ui/theme-switcher';
import { NavLink } from './nav-link';
import { sections } from './sections';

export function AppShell({ children }: { children: React.ReactNode }) {
  const t = useT();

  return (
    <div className="flex min-h-dvh">
      <div className="flex w-60 flex-col justify-between border-r p-3">
        <nav aria-label={t('nav.label')} className="flex flex-col gap-1">
          {sections.map((section) => (
            <NavLink key={section.id} section={section} />
          ))}
        </nav>
        <div className="flex gap-1">
          <LanguageSwitcher />
          <ThemeSwitcher />
        </div>
      </div>
      <main className="flex-1">{children}</main>
    </div>
  );
}
