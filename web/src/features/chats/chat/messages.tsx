'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useWaking } from '@/shared/lib/use-waking';
import { LoadError } from '@/shared/ui/load-error';
import { Skeleton } from '@/shared/ui/skeleton';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useLastNews, type Chat } from '../api';
import { MessageView } from './message-view';
import { useReadMark } from './use-read-mark';
import { useScrollPlace } from './use-scroll-place';

type Props = { chat: Chat; older: { isFetching: boolean; error?: unknown }; onOlder: () => void };

// The messages from old to new. Older ones are asked for when their beginning is close.
export function Messages({ chat, older, onOlder }: Props) {
  const t = useT();
  const { username, messages, next } = chat;
  const scroller = useScrollPlace(messages);
  useReadMark(scroller, username, messages);
  const waking = useWaking(older.isFetching);
  const [openedAt] = useState(() => Date.now());
  const minute = Math.floor((useLastNews().fulfilledTimeStamp ?? openedAt) / 60_000);

  const beginning = useRef<HTMLDivElement>(null);
  const [isClose, setIsClose] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setIsClose(entry!.isIntersecting), {
      root: scroller.current,
      rootMargin: '300px 0px 0px',
    });
    observer.observe(beginning.current!);
    return () => observer.disconnect();
  }, [scroller]);

  const ask = useEffectEvent(onOlder);
  const wantsOlder = isClose && next !== null && !older.isFetching && !older.error;
  useEffect(() => {
    if (wantsOlder) ask();
  }, [wantsOlder, next]);

  return (
    // the browser must not move it too (use-scroll-place.ts)
    <div ref={scroller} role="log" aria-label={username} tabIndex={0} className="min-h-0 flex-1 overflow-y-auto px-4 [overflow-anchor:none]">
      <div ref={beginning} />
      {waking && <WakingMessage className="py-4" />}
      {older.isFetching && !waking && (
        <div role="status" aria-label={t('loading')} className="py-3">
          <Skeleton className="h-9 w-1/2" />
        </div>
      )}
      {!!older.error && !older.isFetching && <LoadError error={older.error} onRetry={onOlder} className="min-h-0 py-4" />}
      {messages.length === 0 && next === null ? (
        <p className="py-16 text-center text-muted-foreground">{t('chat.none')}</p>
      ) : (
        <ul className="flex flex-col py-3">
          {messages.map((message) => (
            <MessageView key={message.id} message={message} own={message.author !== username} minute={minute} />
          ))}
        </ul>
      )}
    </div>
  );
}
