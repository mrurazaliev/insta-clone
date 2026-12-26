'use client';

import { useT } from '@/shared/lib/i18n/use-t';
import { useBell } from '../use-bell';
import { NotificationsList } from './notifications-list';

// The section opened by its address. From the menu it is a panel (notifications-panel.tsx).
export function NotificationsScreen() {
  const t = useT();
  useBell();

  return (
    <div className="mx-auto max-w-xl py-6 sm:px-2">
      <h1 className="px-4 pb-4 text-xl font-semibold">{t('nav.notifications')}</h1>
      <NotificationsList />
    </div>
  );
}
