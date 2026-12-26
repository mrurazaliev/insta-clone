'use client';

import { NavCount } from '@/shared/layout/nav-count';
import { useEffect } from 'react';
import { useBetweenFeatures } from '@/shared/lib/between-features';
import { useT } from '@/shared/lib/i18n/use-t';
import { useLastNews } from './api';
import { useNews } from './use-news';

export function NewsWatcher() {
  useNews();
  const { data, fulfilledTimeStamp } = useLastNews();
  const { noticeCall } = useBetweenFeatures();
  const call = data?.call;
  useEffect(() => {
    if (call) noticeCall(call);
  }, [call, fulfilledTimeStamp, noticeCall]);
  return null;
}

// How many chats have new messages, for the menu.
export function UnreadCount({ className }: { className?: string }) {
  const t = useT();
  const unread = useLastNews().data?.unread ?? 0;
  return <NavCount n={unread} label={t('chat.unread', { n: unread })} className={className} />;
}
