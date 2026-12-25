'use client';

import { useSyncExternalStore } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { LogoIcon, Wordmark } from '@/shared/ui/logo';

const never = () => () => {};

// The opening screen. It is in the page that the server sends and goes when the scripts of the site have started.
// If they never do, it goes by itself after 5 seconds (globals.css).
export function Splash() {
  const t = useT();
  const started = useSyncExternalStore(never, () => true, () => false);
  if (started) return null;

  return (
    <div role="status" aria-label={t('loading')} className="splash fixed inset-0 z-60 flex items-center justify-center bg-background">
      <div aria-hidden className="contents">
        <LogoIcon className="size-20" />
        <Wordmark className="absolute inset-x-0 bottom-8 text-center" />
      </div>
    </div>
  );
}
