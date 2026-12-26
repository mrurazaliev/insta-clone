'use client';

import { useEffect, useEffectEvent } from 'react';
import { useBetweenFeatures } from '@/shared/lib/between-features';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { useLastNews } from './api';
import { useNews } from './use-news';

export function NewsWatcher() {
  useNews();
  const { noticeCall } = useBetweenFeatures();
  const call = useLastNews().data?.call;
  const notice = useEffectEvent(() => call && noticeCall(call));
  const id = call?.id;
  useEffect(() => {
    if (id) notice();
  }, [id]);
  return null;
}

// How many chats have new messages, for the menu.
export function UnreadCount({ className }: { className?: string }) {
  const t = useT();
  const unread = useLastNews().data?.unread;
  if (!unread) return null;

  return (
    <>
      <span
        aria-hidden
        // over the corner of the icon, which stands in the middle or, with names beside it, at the left
        className={cn(
          'absolute top-1 left-1/2 min-w-5 rounded-full bg-danger px-1 text-center text-xs leading-5 font-bold text-background xl:group-data-labels/menu:left-6',
          className,
        )}
      >
        {unread > 99 ? '99+' : unread}
      </span>
      <span className="sr-only">{t('chat.unread', { n: unread })}</span>
    </>
  );
}
