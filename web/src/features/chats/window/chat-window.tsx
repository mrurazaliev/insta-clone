'use client';

import { ArrowLeft, Maximize2, Send, SquarePen, X, type LucideIcon } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { useOpenChat } from '../api';
import { CallButtons } from '../chat/call-buttons';
import { Chat } from '../chat/chat';
import { ChatPerson } from '../chat/chat-person';
import type { LeaveHandle } from '../chat/message-form';
import { ChatList } from '../list/chat-list';
import { NoRequests, RequestsLink } from '../list/requests-link';
import { NewMessage } from '../new/new-message';
import { UnreadCount } from '../unread-count';

type View = { name: 'list' } | { name: 'requests' } | { name: 'new' } | { name: 'chat'; username: string };

// The small window of chats over any section of a wide screen, or the button that opens it.
// In «Messages» and on a narrow screen it is only hidden: an unsent text stays in it.
export function ChatWindow() {
  const [view, setView] = useState<View | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const isOpen = view !== null;
  const shown = usePathname().split('/')[1] === 'messages' ? 'hidden' : 'hidden xl:flex';

  useEffect(() => {
    if (wasOpen.current && !isOpen) opener.current?.focus();
    wasOpen.current = isOpen;
  }, [isOpen]);

  if (!view) return <Opener ref={opener} onOpen={() => setView({ name: 'list' })} className={shown} />;
  return <OpenWindow view={view} onView={setView} className={shown} />;
}

function Opener({ ref, onOpen, className }: { ref: React.Ref<HTMLButtonElement>; onOpen: () => void; className: string }) {
  const t = useT();
  return (
    <button
      ref={ref}
      type="button"
      onClick={onOpen}
      className={cn(
        'fixed right-6 bottom-6 z-30 h-14 items-center gap-3 rounded-full border bg-popover px-5 font-semibold text-popover-foreground shadow-lg outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      <Send aria-hidden className="size-6" />
      {t('nav.messages')}
      <UnreadCount className="static" />
    </button>
  );
}

const titles = { list: 'nav.messages', requests: 'chat.requestsTitle', new: 'chat.newMessage' } as const;

const pageOf = (view: View) => ({ list: '/messages', requests: '/messages', new: '/messages?new', chat: `/messages/${view.name === 'chat' && view.username}` })[view.name];

function OpenWindow({ view, onView, className }: { view: View; onView: (view: View | null) => void; className: string }) {
  const t = useT();
  const router = useRouter();
  const element = useRef<HTMLElement>(null);
  const chat = useRef<LeaveHandle>(null);
  const isList = view.name === 'list';

  // an open chat asks first, when a text in it would be lost
  const leave = (go: () => void) => (chat.current ? chat.current.leave(go) : go());
  const openChat = (username: string) => onView({ name: 'chat', username });

  // the button that was pressed is gone, the search takes the focus itself
  useEffect(() => {
    if (!element.current?.contains(document.activeElement)) element.current?.focus();
  }, [view]);

  return (
    <section
      ref={element}
      tabIndex={-1}
      aria-label={t('nav.messages')}
      className={cn(
        'fixed right-6 bottom-6 z-30 h-[min(36rem,calc(100dvh-3rem))] w-90 flex-col overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-lg outline-none',
        className,
      )}
    >
      <header className="flex h-14 shrink-0 items-center gap-1 border-b px-2">
        {!isList && <IconButton icon={ArrowLeft} label={t('create.back')} onClick={() => leave(() => onView({ name: 'list' }))} />}
        {view.name === 'chat' ? (
          <Person key={view.username} username={view.username} />
        ) : (
          <h2 className={cn('min-w-0 flex-1 truncate font-semibold', isList && 'pl-2')}>{t(titles[view.name])}</h2>
        )}
        {isList && <IconButton icon={SquarePen} label={t('chat.newMessage')} onClick={() => onView({ name: 'new' })} />}
        <IconButton
          icon={Maximize2}
          label={t('chat.fullPage')}
          onClick={() =>
            leave(() => {
              onView(null);
              router.push(pageOf(view));
            })
          }
        />
        <IconButton icon={X} label={t('action.close')} onClick={() => leave(() => onView(null))} />
      </header>
      {view.name === 'list' && (
        <div className="relative min-h-0 flex-1 overflow-y-auto">
          <div className="flex justify-end px-3 pt-2">
            <RequestsLink onOpen={() => onView({ name: 'requests' })} />
          </div>
          <ChatList onOpen={openChat} empty={<p className="px-8 py-16 text-center text-muted-foreground">{t('chat.noneYet')}</p>} />
        </div>
      )}
      {view.name === 'requests' && (
        <div className="relative min-h-0 flex-1 overflow-y-auto">
          <ChatList key="requests" requests onOpen={openChat} empty={<NoRequests />} />
        </div>
      )}
      {view.name === 'new' && <NewMessage onChat={openChat} />}
      {view.name === 'chat' && <Chat username={view.username} leaveRef={chat} onDeclined={() => onView({ name: 'list' })} />}
    </section>
  );
}

// The chat under it asks the server; until the answer only the username is known.
function Person({ username }: { username: string }) {
  const chat = useOpenChat(username);
  return (
    <>
      <ChatPerson person={chat ?? { username, name: '', avatar: null }} small />
      {chat && <CallButtons chat={chat} />}
    </>
  );
}

function IconButton({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <Button variant="ghost" size="icon" aria-label={label} title={label} onClick={onClick}>
      <Icon aria-hidden className="size-5" />
    </Button>
  );
}
