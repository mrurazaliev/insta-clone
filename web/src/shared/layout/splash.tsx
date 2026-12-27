'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useWaking } from '@/shared/lib/use-waking';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { pageOpened } from '@/shared/store/server-slice';
import { LogoIcon, Wordmark } from '@/shared/ui/logo';
import { WakingMessage } from '@/shared/ui/waking-message';
import { guestPaths, openPaths } from './sections';

const never = () => () => {};

// an answer can lead to the next request of the page, which is sent a moment later
const moment = 50;

// True from the time when every first request of the page has its answer, data or an error (CR-023).
function useAnswered() {
  // nothing on these pages waits for data
  const isForm = [...guestPaths, ...openPaths].includes(usePathname());
  const isWaiting = useAppSelector(({ server }) => server.waits > 0);
  const answered = useAppSelector(({ server }) => server.opened);
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (isWaiting || answered) return;
    const timer = setTimeout(() => dispatch(pageOpened()), moment);
    return () => clearTimeout(timer);
  }, [isWaiting, answered, dispatch]);

  return isForm || answered;
}

// The opening screen. It is in the page that the server sends and goes when the page is ready.
// If the scripts of the site never start, it goes by itself after 5 seconds (globals.css).
export function Splash() {
  const t = useT();
  const started = useSyncExternalStore(never, () => true, () => false);
  const answered = useAnswered();
  const waking = useWaking(!answered);
  if (started && answered) return null;

  return (
    <>
      <div
        role="status"
        aria-label={t('loading')}
        data-started={started || undefined}
        className="splash fixed inset-0 z-60 flex items-center justify-center bg-background"
      >
        <div aria-hidden className="contents">
          <LogoIcon className="size-20" />
          <Wordmark className="absolute inset-x-0 bottom-8 text-center" />
        </div>
      </div>
      {/* beside the screen, not in it: a screen reader hears each of the two once */}
      {waking && <WakingMessage className="fixed inset-x-4 top-1/2 z-60 mt-16 text-sm" />}
    </>
  );
}
