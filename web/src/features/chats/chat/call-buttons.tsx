import { Phone, Video } from 'lucide-react';
import { useBetweenFeatures } from '@/shared/lib/between-features';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import type { Chat } from '../api';

// Only somebody with whom there is a chat already can be called (028).
export function CallButtons({ chat: { username, name, avatar, messages, request } }: { chat: Chat }) {
  const t = useT();
  const { startCall } = useBetweenFeatures();
  if (messages.length === 0 || request === 'waiting') return null;

  return (
    <div className="flex shrink-0">
      {([['call.voice', Phone], ['call.video', Video]] as const).map(([label, Icon]) => (
        <Button
          key={label}
          variant="ghost"
          size="icon"
          aria-label={t(label)}
          title={t(label)}
          onClick={() => startCall({ username, name, avatar }, label === 'call.video')}
        >
          <Icon aria-hidden className="size-5" />
        </Button>
      ))}
    </div>
  );
}
