'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useAppDispatch } from '@/shared/store/hooks';
import { sectionOpened } from '@/shared/store/server-slice';
import { LogoIcon, Wordmark } from '@/shared/ui/logo';
import { MoreMenu } from './more-menu';
import { NavLink } from './nav-link';
import { sections, type SectionId } from './sections';

// Phones have no room for all the icons below: notifications move to the top bar.
const bottomSections = sections.filter((section) => section.id !== 'notifications');
const notifications = sections.filter((section) => section.id === 'notifications');

// The layout changes by CSS only: bars above and below, or from md (768 px) a column of icons, which opens with names.
// `createItem`, my photo and the numbers at «Messages» and «Notifications» come from the layout: `shared` does not know the features.
type Props = { createItem: React.ReactNode; photo: React.ReactNode; newChats: React.ReactNode; newNotifications: React.ReactNode; children: React.ReactNode };

export function AppShell({ createItem, photo, newChats, newNotifications, children }: Props) {
  const t = useT();
  const path = usePathname();
  const dispatch = useAppDispatch();
  const counts: Partial<Record<SectionId, React.ReactNode>> = { messages: newChats, notifications: newNotifications };

  // every section waits for a sleeping server for its own 90 seconds (003-AC14)
  useEffect(() => {
    dispatch(sectionOpened(Date.now()));
  }, [path, dispatch]);

  // «Back» can bring a page out of the browser's memory, after logout too (002-AC31)
  useEffect(() => {
    const reload = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener('pageshow', reload);
    return () => window.removeEventListener('pageshow', reload);
  }, []);

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b bg-background px-3 md:hidden">
        <Wordmark />
        <div className="flex items-center">
          {createItem}
          {notifications.map((section) => (
            <NavLink key={section.id} section={section} photo={photo} count={counts[section.id]} className="p-2.5" />
          ))}
          <MoreMenu className="p-2.5" />
        </div>
      </header>

      {/* the column keeps its narrow place, so the page stays where it is when the menu opens above it (032-AC2) */}
      <div className="menu sticky top-0 z-20 hidden h-dvh w-18 shrink-0 md:block">
        <div className="flex h-full w-18 flex-col gap-6 overflow-hidden border-r bg-background p-3 duration-200 menu-open:w-60 menu-open:shadow-lg motion-safe:transition-[width]">
          <div className="flex h-10 items-center px-3">
            <LogoIcon className="shrink-0" />
          </div>
          <nav aria-label={t('nav.label')} className="flex flex-1 flex-col gap-1">
            {sections.map((section) => (
              <NavLink key={section.id} section={section} photo={photo} count={counts[section.id]} />
            ))}
          </nav>
          <div className="flex flex-col gap-1">
            {createItem}
            <MoreMenu className="justify-start" />
          </div>
        </div>
      </div>

      {/* a window that closed can put the focus here (dialog.tsx) */}
      <main tabIndex={-1} className="min-w-0 flex-1 pb-14 outline-none md:pb-0">{children}</main>

      <nav
        aria-label={t('nav.label')}
        className="fixed inset-x-0 bottom-0 z-10 flex h-14 items-center justify-around border-t bg-background md:hidden"
      >
        {bottomSections.map((section) => (
          <NavLink key={section.id} section={section} photo={photo} count={counts[section.id]} />
        ))}
      </nav>
    </div>
  );
}
