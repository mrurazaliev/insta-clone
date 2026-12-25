'use client';

import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useWaking } from '@/shared/lib/use-waking';
import { cn } from '@/shared/lib/utils';
import { Avatar } from '@/shared/ui/avatar';
import { LoadError } from '@/shared/ui/load-error';
import { Spinner } from '@/shared/ui/spinner';
import { TextField } from '@/shared/ui/text-field';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useGetPeopleQuery } from '../api';

// not every letter that is typed quickly is a request
const pause = 200;

type Props = {
  picked: string | null;
  // nothing when the text has changed: who was picked may not be in the list any more
  onPick: (username: string | null) => void;
};

// Finds people by the username or the name, one of them can be picked.
export function PersonSearch({ picked, onPick }: Props) {
  const t = useT();
  const [typed, setTyped] = useState('');
  // people are used to «@» before a username
  const text = typed.trim().replace(/^@/, '');
  const [asked, setAsked] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setAsked(text), pause);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 p-4 pb-0">
      <TextField
        label={t('chat.to')}
        value={typed}
        onChange={(event) => {
          setTyped(event.target.value);
          onPick(null);
        }}
        autoFocus
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        {text && (asked === text ? <Found text={text} picked={picked} onPick={onPick} /> : <Spinner className="mx-auto my-4" />)}
      </div>
    </div>
  );
}

function Found({ text, picked, onPick }: Props & { text: string }) {
  const t = useT();
  const { currentData: people, error, isError, isFetching, refetch } = useGetPeopleQuery(text);
  const waking = useWaking(isFetching);

  if (isError && !isFetching) return <LoadError error={error} onRetry={refetch} className="min-h-0 py-4" />;
  if (waking) return <WakingMessage className="py-4 text-sm" />;
  if (!people) return <Spinner className="mx-auto my-4" />;
  if (people.length === 0) {
    return (
      <p role="status" className="py-4 text-center text-sm text-muted-foreground">
        {t('chat.noResults')}
      </p>
    );
  }

  return (
    <ul className="flex flex-col p-0.5">
      {people.map(({ username, name, avatar }) => (
        <li key={username}>
          <button
            type="button"
            aria-pressed={picked === username}
            onClick={() => onPick(username)}
            className="flex w-full items-center gap-3 rounded-lg p-2 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Avatar username={username} link={avatar} className="size-11" />
            <span className="flex min-w-0 flex-1 flex-col text-sm">
              <span className="truncate font-semibold">{username}</span>
              {name && <span className="truncate text-muted-foreground">{name}</span>}
            </span>
            <span
              className={cn(
                'flex size-5 shrink-0 items-center justify-center rounded-full border',
                picked === username && 'border-primary bg-primary text-primary-foreground',
              )}
            >
              {picked === username && <Check aria-hidden className="size-3.5" />}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
