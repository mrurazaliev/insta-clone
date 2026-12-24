'use client';

import { useEffect, useState } from 'react';
import { useAppSelector } from '@/shared/store/hooks';
import { useOnline } from './use-online';

const quiet = 5_000;

// True while the server is waking up: something is waiting for it, and it has been silent for 5 seconds.
// `active` says that this part of the screen is among those who wait.
export function useWaking(active: boolean) {
  const online = useOnline();
  const silentSince = useAppSelector(({ server }) =>
    server.waits > 0 && server.answeredAt < server.waitingSince ? server.waitingSince : 0,
  );
  // the silence that has lasted for 5 seconds
  const [longSince, setLongSince] = useState(0);

  useEffect(() => {
    if (!silentSince) return;
    const timer = setTimeout(() => setLongSince(silentSince), silentSince + quiet - Date.now());
    return () => clearTimeout(timer);
  }, [silentSince]);

  return active && online && silentSince > 0 && longSince === silentSince;
}
