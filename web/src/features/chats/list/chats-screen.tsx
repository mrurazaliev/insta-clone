'use client';

import { SquarePen } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { NewInstant } from '@/features/instants/components/new-instant';
import { WaitingInstants } from '@/features/instants/components/waiting-instants';
import { useT } from '@/shared/lib/i18n/use-t';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { NewMessage } from '../new/new-message';
import { ChatList } from './chat-list';

// The section «Messages».
export function ChatsScreen() {
  const t = useT();
  const router = useRouter();
  // `?new` opens «New message» at once: the small window of chats leads here
  const startsNew = useSearchParams().has('new');
  const [isNewOpen, setIsNewOpen] = useState(startsNew);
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
    <div className="mx-auto max-w-xl py-4">
      <header className="flex items-center justify-between px-4 py-2">
        <h1 className="text-xl font-semibold">{t('nav.messages')}</h1>
        <NewInstant />
        <Button variant="ghost" size="icon" aria-label={t('chat.newMessage')} title={t('chat.newMessage')} onClick={openNew}>
          <SquarePen aria-hidden className="size-6" />
        </Button>
      </header>
      <WaitingInstants />
      <ChatList />
      {isNewOpen && (
        <Dialog title={t('chat.newMessage')} onClose={closeNew}>
          <div className="flex min-h-0 flex-1 flex-col md:grow-0 md:basis-[28rem]">
            <NewMessage
              onChat={async (username) => {
                await closeNew();
                router.push(`/messages/${username}`);
              }}
            />
          </div>
        </Dialog>
      )}
    </div>
  );
}
