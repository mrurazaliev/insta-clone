'use client';

import { ArrowLeft, Search, SquarePen } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { NewInstant } from '@/features/instants/components/new-instant';
import { WaitingInstants } from '@/features/instants/components/waiting-instants';
import { useGetAccountQuery } from '@/shared/api/account-api';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { cleanSearch, FoundPeople, longestSearch, PersonLine, personRow } from '../new/found-people';
import { ChatList } from './chat-list';
import { NoRequests, RequestsLine } from './requests-line';

// The list of chats; while something is typed above it, people take its place.
export function ChatsColumn({ opened, onNew }: { opened: string | null; onNew: () => void }) {
  const t = useT();
  const me = useGetAccountQuery().data?.username;
  const [typed, setTyped] = useState('');
  const text = cleanSearch(typed);
  // empty until the requests were opened once
  const [inRequests, setInRequests] = useState<boolean>();
  // a chat is open: the search has done its work
  const [before, setBefore] = useState(opened);
  if (opened !== before) {
    setBefore(opened);
    setTyped('');
  }

  return (
    <>
      <div className="flex shrink-0 flex-col gap-3 px-4 pt-4">
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-xl font-bold">{me}</p>
          <NewInstant />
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
        <div className="flex items-center gap-1">
          {inRequests && (
            <Button variant="ghost" size="icon" autoFocus aria-label={t('create.back')} title={t('create.back')} onClick={() => setInRequests(false)}>
              <ArrowLeft aria-hidden className="size-5" />
            </Button>
          )}
          <h1 className="font-semibold">{t(inRequests ? 'chat.requestsTitle' : 'nav.messages')}</h1>
        </div>
      </div>
      {/* `relative` keeps the hidden texts of the rows inside, otherwise the page itself gets longer */}
      <div className="relative py-2 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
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
        ) : inRequests ? (
          <ChatList key="requests" requests opened={opened} empty={<NoRequests />} />
        ) : (
          <>
            <WaitingInstants />
            <RequestsLine onOpen={() => setInRequests(true)} autoFocus={inRequests === false} />
            <ChatList opened={opened} />
          </>
        )}
      </div>
    </>
  );
}
