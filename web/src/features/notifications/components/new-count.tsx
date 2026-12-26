'use client';

import { NavCount } from '@/shared/layout/nav-count';
import { useT } from '@/shared/lib/i18n/use-t';
import { useNewNotifications } from '../api';

// Says in the menu that there are new notifications; how many is only heard.
export function NewCount() {
  const t = useT();
  const n = useNewNotifications();
  return <NavCount dot n={n} label={t('notification.new', { n: n > 99 ? '99+' : n })} />;
}
