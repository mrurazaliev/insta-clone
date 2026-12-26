'use client';

import { Send } from 'lucide-react';
import { useRouter, useSearchParams, useSelectedLayoutSegment } from 'next/navigation';
import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import { askToLeave } from '@/shared/lib/use-leave-question';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { NewMessage } from '../new/new-message';
import { AboutRequests } from './about-requests';
import { ChatsColumn } from './chats-column';

// The section «Messages»: the list and the open chat side by side, on a narrow screen only one of them.
// `children` is the page of the open chat.
export function ChatsScreen({ children }: { children: React.ReactNode }) {
  const t = useT();
  const router = useRouter();
  const opened = useSelectedLayoutSegment()?.toLowerCase() ?? null;
  // `?new` opens «New message» at once: the small window of chats leads here
  const startsNew = useSearchParams().has('new');
  const [isNewOpen, setIsNewOpen] = useState(startsNew);
  // empty until the requests were opened once
  const [inRequests, setInRequests] = useState<boolean>();
  const { enter, leave } = useBackGuard(() => {
    setIsNewOpen(false);
    return true;
  });

  const openNew = () => {
    enter();
    setIsNewOpen(true);
  };
  const closeNew = async () => {
    setIsNewOpen(false);
    await leave();
    // so that a reload does not open it again
    if (startsNew) window.history.replaceState(null, '', '/messages');
  };

  return (
    <div className="lg:flex lg:h-dvh">
      <div
        className={cn(
          // as high as the screen between the bars, so the corner of the column is at its bottom
          'mx-auto flex min-h-[calc(100dvh-7rem)] max-w-xl flex-col md:min-h-dvh lg:mx-0 lg:flex lg:min-h-0 lg:w-90 lg:shrink-0 lg:border-r',
          opened && 'hidden',
        )}
      >
        <ChatsColumn opened={opened} onNew={openNew} inRequests={inRequests} onRequests={setInRequests} />
      </div>
      <div className={cn('min-w-0 flex-1', !opened && 'hidden lg:block')}>{opened ? children : inRequests ? <AboutRequests /> : <NoChat onNew={openNew} />}</div>
      {isNewOpen && (
        <Dialog title={t('chat.newMessage')} centred onClose={closeNew}>
          <div className="flex min-h-0 flex-1 flex-col md:grow-0 md:basis-[28rem]">
            <NewMessage
              onChat={async (username) => {
                await closeNew();
                askToLeave(() => router.push(`/messages/${username}`));
              }}
            />
          </div>
        </Dialog>
      )}
    </div>
  );
}

// The right column while no chat is open.
function NoChat({ onNew }: { onNew: () => void }) {
  const t = useT();

  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
      <span className="mb-2 flex size-24 items-center justify-center rounded-full border-2 border-foreground">
        <Send aria-hidden className="size-11" />
      </span>
      <h2 className="text-xl">{t('chat.yours')}</h2>
      <p className="text-sm text-muted-foreground">{t('chat.about')}</p>
      <Button onClick={onNew} className="mt-3">
        {t('chat.start')}
      </Button>
    </div>
  );
}
