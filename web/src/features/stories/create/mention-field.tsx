'use client';

import { useEffect, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useOnline } from '@/shared/lib/use-online';
import { useWaking } from '@/shared/lib/use-waking';
import { LoadError } from '@/shared/ui/load-error';
import { Skeleton } from '@/shared/ui/skeleton';
import { TextField } from '@/shared/ui/text-field';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useGetUsernamesQuery } from '../api';

// not every letter of a name that is typed quickly is a request
const pause = 200;

type Props = {
  // names that are already on the frame
  without: string[];
  onPick: (username: string) => void;
};

// Finds a person by the beginning of the name.
export function MentionField({ without, onPick }: Props) {
  const t = useT();
  const [text, setText] = useState('');
  // names have no capital letters, and people are used to «@» before them
  const start = text.trim().toLowerCase().replace(/^@/, '');
  const [asked, setAsked] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setAsked(start), pause);
    return () => clearTimeout(timer);
  }, [start]);

  return (
    <div className="flex flex-col gap-2">
      <TextField
        label={t('auth.username')}
        value={text}
        onChange={(event) => setText(event.target.value)}
        autoFocus
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
      />
      {start && asked && <Hints start={start} asked={asked} without={without} onPick={onPick} />}
    </div>
  );
}

// `asked` is what the server was asked about, `start` is what is in the field now
function Hints({ start, asked, without, onPick }: Props & { start: string; asked: string }) {
  const t = useT();
  const online = useOnline();
  const { data, currentData, error, isError, isFetching, refetch } = useGetUsernamesQuery({ start: asked, without });
  const waking = useWaking(isFetching);

  // names that still suit stay while the next ones load
  const names = data?.filter((name) => name.startsWith(start)) ?? [];
  const isAnswered = currentData !== undefined && !isFetching && asked === start;

  return (
    <>
      {names.length > 0 && (
        <ul aria-label={t('auth.username')} className="flex flex-col">
          {names.map((name) => (
            <li key={name}>
              <button
                type="button"
                onClick={() => onPick(name)}
                className="w-full rounded-lg px-3 py-2 text-left text-sm wrap-anywhere outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {isError && !isFetching ? (
        online ? (
          <LoadError error={error} onRetry={refetch} className="min-h-0 py-2 text-sm" />
        ) : (
          <p role="status" className="py-2 text-center text-sm">
            {t('error.offline')}
          </p>
        )
      ) : waking ? (
        <WakingMessage className="py-2 text-sm" />
      ) : isAnswered ? (
        names.length === 0 && (
          <p role="status" className="py-2 text-center text-sm">
            {t('newStory.nobody')}
          </p>
        )
      ) : (
        names.length === 0 && (
          <div role="status" aria-label={t('loading')} className="py-2">
            <Skeleton className="h-5 w-1/2" />
          </div>
        )
      )}
    </>
  );
}
