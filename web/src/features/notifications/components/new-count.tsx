'use client';

import { NavCount } from '@/shared/layout/nav-count';
import { useT } from '@/shared/lib/i18n/use-t';
import { useNewNotifications } from '../api';

// How many notifications are new, for the menu.
export function NewCount() {
  const t = useT();
  const n = useNewNotifications();
  return <NavCount n={n} label={t('notification.new', { n: n > 99 ? '99+' : n })} />;
}
