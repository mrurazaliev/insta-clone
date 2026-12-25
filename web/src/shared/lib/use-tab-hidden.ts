'use client';

import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}

// True while the person looks at another tab.
export const useTabHidden = () =>
  useSyncExternalStore(subscribe, () => document.visibilityState === 'hidden', () => false);
