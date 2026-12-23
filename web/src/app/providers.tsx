'use client';

import { useState } from 'react';
import { Provider } from 'react-redux';
import { OfflineBanner } from '@/shared/layout/offline-banner';
import type { Preferences } from '@/shared/store/preferences-slice';
import { makeStore } from '@/shared/store/store';

export function Providers({ preferences, children }: { preferences: Preferences; children: React.ReactNode }) {
  const [store] = useState(() => makeStore(preferences));

  return (
    <Provider store={store}>
      {children}
      <OfflineBanner />
    </Provider>
  );
}
