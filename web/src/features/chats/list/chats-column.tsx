'use client';

import { ArrowLeft, Search, SquarePen } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { NotesRow } from '@/features/notes/components/notes-row';
import { InstantsCorner } from '@/features/instants/components/instants-corner';
import { useGetAccountQuery } from '@/shared/api/account-api';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { cleanSearch, FoundPeople, longestSearch, PersonLine, personRow } from '../new/found-people';
import { ChatList } from './chat-list';
import { NoRequests, RequestsLink } from './requests-link';

type Props = {
  opened: string | null;
  onNew: () => void;
  // empty until the requests were opened once
  inRequests?: boolean;
  onRequests: (isOpen: boolean) => void;
};

// The list of chats; while something is typed above it, people take its place. Or the requests of strangers (031).
export function ChatsColumn({ opened, onNew, inRequests, onRequests }: Props) {
  const t = useT();
  const me = useGetAccountQuery().data?.username;
  const [typed, setTyped] = useState('');
  const text = cleanSearch(typed);
  // a chat is open: the search has done its work
  const [before, setBefore] = useState(opened);
  if (opened !== before) {
    setBefore(opened);
    setTyped('');
  }

  if (inRequests) {
    return (
      <>
        <div className="flex shrink-0 items-center gap-2 px-2 pt-4 pb-2">
          <Button variant="ghost" size="icon" autoFocus aria-label={t('create.back')} title={t('create.back')} onClick={() => onRequests(false)}>
            <ArrowLeft aria-hidden className="size-6" />
          </Button>
          <h1 className="min-w-0 truncate text-xl font-bold">{t('chat.requestsTitle')}</h1>
        </div>
        <div className={scrolls}>
          <ChatList requests opened={opened} empty={<NoRequests />} />
        </div>
      </>
    );
  }

  return (
    <>
      <div className="flex shrink-0 flex-col gap-3 px-4 pt-4">
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-xl font-bold">{me}</p>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('chat.newMessage')}
            title={t('chat.newMessage')}
            onClick={onNew}
            className="shrink-0"
          >
            <SquarePen aria-hidden className="size-6" />
          </Button>
        </div>
        <label className="flex h-10 items-center gap-3 rounded-full bg-muted px-4 focus-within:ring-2 focus-within:ring-ring">
          <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <input
            type="search"
            aria-label={t('chat.search')}
            placeholder={t('chat.search')}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            maxLength={longestSearch}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
        </label>
        <NotesRow />
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-semibold">{t('nav.messages')}</h1>
          <RequestsLink onOpen={() => onRequests(true)} autoFocus={inRequests === false} />
        </div>
      </div>
      <div className={scrolls}>
        <div className="flex-1">
          {text ? (
            <div className="px-2">
              <FoundPeople text={text}>
                {(person) => (
                  <Link href={`/messages/${person.username}`} prefetch={false} className={personRow}>
                    <PersonLine person={person} />
                  </Link>
                )}
              </FoundPeople>
            </div>
          ) : (
            <ChatList opened={opened} empty={<NoChats onNew={onNew} />} />
          )}
        </div>
        <InstantsCorner />
      </div>
    </>
  );
}

// `relative` keeps the hidden texts of the rows inside, otherwise the page itself gets longer
const scrolls = 'relative flex flex-1 flex-col pt-2 lg:min-h-0 lg:overflow-y-auto';

// On a wide screen the button stands at the right (chats-screen.tsx).
function NoChats({ onNew }: { onNew: () => void }) {
  const t = useT();
  return (
    <div className="flex flex-col items-start gap-4 px-4 py-3">
      <p className="text-sm text-muted-foreground">{t('chat.noneYet')}</p>
      <Button onClick={onNew} className="h-11 md:h-9 lg:hidden">
        {t('chat.start')}
      </Button>
    </div>
  );
}
