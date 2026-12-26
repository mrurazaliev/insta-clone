'use client';

import { BetweenFeaturesProvider, useBetweenFeatures } from '@/shared/lib/between-features';
import { CallWindow } from './call-window';
import { IncomingCall } from './incoming-call';
import { useCall } from './use-call';

// Holds the call of this person above all pages, so it lives while they move between them (028-AC10).
export function CallProvider({ children }: { children: React.ReactNode }) {
  const others = useBetweenFeatures();
  const { talk, incoming, control } = useCall();

  return (
    <BetweenFeaturesProvider value={{ ...others, startCall: control.start, noticeCall: control.notice }}>
      {children}
      {talk && <CallWindow talk={talk} control={control} />}
      {incoming && <IncomingCall call={incoming} control={control} />}
    </BetweenFeaturesProvider>
  );
}
