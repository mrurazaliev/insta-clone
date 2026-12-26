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

// Phones have no room for seven icons below: notifications move to the top bar.
const bottomSections = sections.filter((section) => section.id !== 'notifications');
const notifications = sections.filter((section) => section.id === 'notifications');

// The layout changes by CSS only: below md (768 px), md, and xl (1280 px), where the menu has labels.
// In «Messages» the list of chats needs their place.
// `createItem` and the numbers at «Messages» and «Notifications» come from the layout: `shared` does not know the features.
type Props = { createItem: React.ReactNode; newChats: React.ReactNode; newNotifications: React.ReactNode; children: React.ReactNode };

export function AppShell({ createItem, newChats, newNotifications, children }: Props) {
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
            <NavLink key={section.id} section={section} count={counts[section.id]} className="p-2" />
          ))}
          <MoreMenu className="p-2" />
        </div>
      </header>

      <div
        data-labels={path.split('/')[1] === 'messages' ? undefined : ''}
        className="group/menu sticky top-0 hidden h-dvh w-[72px] shrink-0 flex-col gap-6 border-r p-3 md:flex xl:data-labels:w-60"
      >
        <div className="flex h-10 items-center justify-center xl:group-data-labels/menu:justify-start xl:group-data-labels/menu:px-3">
          <LogoIcon className="xl:group-data-labels/menu:hidden" />
          <Wordmark className="hidden xl:group-data-labels/menu:inline" />
        </div>
        <nav aria-label={t('nav.label')} className="flex flex-1 flex-col gap-1">
          {sections.map((section) => (
            <NavLink key={section.id} section={section} count={counts[section.id]} className="xl:group-data-labels/menu:justify-start" />
          ))}
        </nav>
        <div className="flex flex-col gap-1">
          {createItem}
          <MoreMenu className="xl:group-data-labels/menu:justify-start" />
        </div>
      </div>

      {/* a window that closed can put the focus here (dialog.tsx) */}
      <main tabIndex={-1} className="flex-1 pb-14 outline-none md:pb-0">{children}</main>

      <nav
        aria-label={t('nav.label')}
        className="fixed inset-x-0 bottom-0 z-10 flex h-14 items-center justify-around border-t bg-background md:hidden"
      >
        {bottomSections.map((section) => (
          <NavLink key={section.id} section={section} count={counts[section.id]} />
        ))}
      </nav>
    </div>
  );
}
