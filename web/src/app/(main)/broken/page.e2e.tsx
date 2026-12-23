'use client';

import { useSyncExternalStore } from 'react';

// Breaks on purpose, to test the crash screen. Built only with E2E=1 (see next.config.ts).
const working = 'The section works';
const subscribe = () => () => {};

export default function BrokenPage() {
  // the server renders nothing, so the failure happens in the browser
  const inBrowser = useSyncExternalStore(subscribe, () => true, () => false);

  if (!inBrowser) return null;
  if (!('fixed' in window)) throw new Error('broken on purpose');

  return <p>{working}</p>;
}
