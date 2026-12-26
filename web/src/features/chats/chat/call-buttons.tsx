import { Phone, Video } from 'lucide-react';
import { useBetweenFeatures } from '@/shared/lib/between-features';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import type { Peer } from '../api';

export function CallButtons({ peer: { username, name, avatar } }: { peer: Peer }) {
  const t = useT();
  const { startCall } = useBetweenFeatures();
  const peer = { username, name, avatar };

  return (
    <div className="flex shrink-0">
      <Button variant="ghost" size="icon" aria-label={t('call.voice')} title={t('call.voice')} onClick={() => startCall(peer, false)}>
        <Phone aria-hidden className="size-5" />
      </Button>
      <Button variant="ghost" size="icon" aria-label={t('call.video')} title={t('call.video')} onClick={() => startCall(peer, true)}>
        <Video aria-hidden className="size-5" />
      </Button>
    </div>
  );
}
