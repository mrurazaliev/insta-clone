'use client';

import { useRef } from 'react';
import { BetweenFeaturesProvider, useBetweenFeatures } from '@/shared/lib/between-features';
import { CallWindow } from './call-window';
import { IncomingCall } from './incoming-call';
import { useCall } from './use-call';

// Holds the call above the pages, so it lives through moving between them (028-AC10).
export function CallProvider({ children }: { children: React.ReactNode }) {
  const others = useBetweenFeatures();
  const { view, start, notice, ...call } = useCall();
  const hangUp = useRef<HTMLButtonElement>(null);

  return (
    <BetweenFeaturesProvider value={{ ...others, startCall: start, noticeCall: notice }}>
      {children}
      {view?.stage === 'incoming' && <IncomingCall view={view} {...call} nextFocus={hangUp} />}
      {view && view.stage !== 'incoming' && <CallWindow view={view} {...call} hangUp={hangUp} />}
    </BetweenFeaturesProvider>
  );
}
