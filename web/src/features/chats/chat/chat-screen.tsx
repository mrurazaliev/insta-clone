'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { buttonVariants } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { LoadState } from '@/shared/ui/load-state';
import { MessageForm } from './message-form';
import { Messages } from './messages';
import { useChat } from './use-chat';

// The page of a chat with one person.
export function ChatScreen({ username }: { username: string }) {
  const t = useT();
  const { request, older, loadOlder, add } = useChat(username);

  // nobody has such a name, or it is one's own
  if (errorData(request.error).code === 'not_found') {
    return <EmptyState text={t('error.notFound')} action={t('action.home')} href="/" />;
  }

  return (
    <LoadState request={request}>
      {(chat) => (
        // phones have a bar above and the menu below
        <div className="mx-auto flex h-[calc(100dvh-7rem)] max-w-2xl flex-col md:h-dvh md:border-x">
          <header className="flex shrink-0 items-center gap-2 border-b p-2">
            <Link href="/messages" aria-label={t('nav.messages')} className={buttonVariants({ variant: 'ghost', size: 'icon' })}>
              <ArrowLeft aria-hidden className="size-5" />
            </Link>
            <h1 className="truncate font-semibold">{chat.username}</h1>
          </header>
          <Messages chat={chat} older={older} onOlder={loadOlder} />
          <MessageForm chat={chat} onSent={add} />
        </div>
      )}
    </LoadState>
  );
}
