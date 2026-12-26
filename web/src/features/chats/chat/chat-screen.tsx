'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useT } from '@/shared/lib/i18n/use-t';
import { buttonVariants } from '@/shared/ui/button';
import { CallButtons } from './call-buttons';
import { Chat } from './chat';
import { ChatPerson } from './chat-person';

// The page of a chat with one person.
export function ChatScreen({ username }: { username: string }) {
  const t = useT();

  return (
    // phones have a bar above and the menu below; on a wide screen the list stands beside it
    <div className="mx-auto flex h-[calc(100dvh-7rem)] max-w-2xl flex-col md:h-dvh md:border-x lg:max-w-none lg:border-x-0">
      <Chat
        username={username}
        header={(chat) => (
          // a long name is cut, it does not make the column wider
          <header className="flex shrink-0 items-center gap-2 border-b p-2 contain-inline-size">
            <Link href="/messages" aria-label={t('nav.messages')} className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'shrink-0 lg:hidden' })}>
              <ArrowLeft aria-hidden className="size-5" />
            </Link>
            <ChatPerson person={chat} />
            {/* before the first message there is no chat to call in */}
            {chat.version > 0 && <CallButtons peer={chat} />}
          </header>
        )}
      />
    </div>
  );
}
