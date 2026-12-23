'use client';

import { useT } from '@/shared/lib/i18n/use-t';
import { LanguageSwitcher } from '@/shared/ui/language-switcher';
import { LogoIcon, Wordmark } from '@/shared/ui/logo';
import { ThemeSwitcher } from '@/shared/ui/theme-switcher';
import { NavLink } from './nav-link';
import { sections } from './sections';

// Phones have no room for seven icons below: notifications move to the top bar.
const bottomSections = sections.filter((section) => section.id !== 'notifications');
const notifications = sections.filter((section) => section.id === 'notifications');

// The layout changes by CSS only: below md (768 px), md, and xl (1280 px).
export function AppShell({ children }: { children: React.ReactNode }) {
  const t = useT();

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b bg-background px-3 md:hidden">
        <Wordmark />
        <div className="flex items-center">
          {notifications.map((section) => (
            <NavLink key={section.id} section={section} className="p-2" />
          ))}
          <LanguageSwitcher />
          <ThemeSwitcher />
        </div>
      </header>

      <div className="sticky top-0 hidden h-dvh w-[72px] shrink-0 flex-col gap-6 border-r p-3 md:flex xl:w-60">
        <div className="flex h-10 items-center justify-center xl:justify-start xl:px-3">
          <LogoIcon className="xl:hidden" />
          <Wordmark className="hidden xl:inline" />
        </div>
        <nav aria-label={t('nav.label')} className="flex flex-1 flex-col gap-1">
          {sections.map((section) => (
            <NavLink key={section.id} section={section} className="xl:justify-start" />
          ))}
        </nav>
        <div className="flex flex-col items-center gap-1 xl:flex-row">
          <LanguageSwitcher />
          <ThemeSwitcher />
        </div>
      </div>

      <main className="flex-1 pb-14 md:pb-0">{children}</main>

      <nav
        aria-label={t('nav.label')}
        className="fixed inset-x-0 bottom-0 z-10 flex h-14 items-center justify-around border-t bg-background md:hidden"
      >
        {bottomSections.map((section) => (
          <NavLink key={section.id} section={section} />
        ))}
      </nav>
    </div>
  );
}
