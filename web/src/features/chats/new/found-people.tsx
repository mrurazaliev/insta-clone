'use client';

import { useEffect, useState } from 'react';
import { useGetAccountQuery } from '@/shared/api/account-api';
import { useSearchPeopleQuery, type Person } from '@/shared/api/search-api';
import type { TextKey } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';
import { useWaking } from '@/shared/lib/use-waking';
import { Avatar } from '@/shared/ui/avatar';
import { LoadError } from '@/shared/ui/load-error';
import { Spinner } from '@/shared/ui/spinner';
import { WakingMessage } from '@/shared/ui/waking-message';

// not every letter that is typed quickly is a request
const pause = 200;
export const longestSearch = 64;

// people are used to «@» before a username
export const cleanSearch = (typed: string) => typed.trim().replace(/^@/, '').trim();

type Props = {
  text: string;
  // what to say when nobody is found
  none?: TextKey;
  // of the list; a column when it is left out
  className?: string;
  children: (person: Person) => React.ReactNode;
};

// The people with this text in the username or the name; `children` draws one of them.
export function FoundPeople({ text, none, className, children }: Props) {
  const [asked, setAsked] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setAsked(text), pause);
    return () => clearTimeout(timer);
  }, [text]);

  if (!text) return null;
  return asked === text ? <Found text={text} none={none} className={className}>{children}</Found> : <Spinner className="mx-auto my-4" />;
}

// The common search also finds oneself and the middle of a username, and here they are not wanted (009-AC68).
function suits({ username, name }: Person, text: string) {
  const part = text.toLowerCase();
  return username.startsWith(part) || name.toLowerCase().includes(part);
}

function Found({ text, none = 'chat.noResults', className = 'flex flex-col p-0.5', children }: Props) {
  const t = useT();
  const { currentData, error, isError, isFetching, refetch } = useSearchPeopleQuery(text);
  const me = useGetAccountQuery().data?.username;
  const waking = useWaking(isFetching);

  if (isError && !isFetching) return <LoadError error={error} onRetry={refetch} className="min-h-0 py-4" />;
  if (waking) return <WakingMessage className="py-4 text-sm" />;
  if (!currentData || !me) return <Spinner className="mx-auto my-4" />;

  const people = currentData.people.filter((person) => person.username !== me && suits(person, text));
  if (people.length === 0) {
    return (
      <p role="status" className="py-4 text-center text-sm text-muted-foreground">
        {t(none)}
      </p>
    );
  }

  return (
    <ul className={className}>
      {people.map((person) => (
        <li key={person.username}>{children(person)}</li>
      ))}
    </ul>
  );
}

export const personRow =
  'flex w-full items-center gap-3 rounded-lg p-2 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring';

export function PersonLine({ person: { username, name, avatar } }: { person: Person }) {
  return (
    <>
      <Avatar username={username} link={avatar} className="size-11" />
      <span className="flex min-w-0 flex-1 flex-col text-sm">
        <span className="truncate font-semibold">{name || username}</span>
        {name && <span className="truncate text-muted-foreground">{username}</span>}
      </span>
    </>
  );
}
