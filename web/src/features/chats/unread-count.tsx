'use client';

import { useEffect, useEffectEvent } from 'react';
import { useBetweenFeatures } from '@/shared/lib/between-features';
import { NavCount } from '@/shared/layout/nav-count';
import { useT } from '@/shared/lib/i18n/use-t';
import { useLastNews } from './api';
import { useNews } from './use-news';

export function NewsWatcher() {
  useNews();
  const { noticeCall } = useBetweenFeatures();
  const { data, fulfilledTimeStamp } = useLastNews();
  const notice = useEffectEvent(() => data?.call && noticeCall(data.call));
  // after every answer: the tab may have been busy with the call before
  useEffect(() => void notice(), [fulfilledTimeStamp]);
  return null;
}

// How many chats have new messages, for the menu.
export function UnreadCount({ className }: { className?: string }) {
  const t = useT();
  const unread = useLastNews().data?.unread ?? 0;
  return <NavCount n={unread} label={t('chat.unread', { n: unread })} className={className} />;
}
