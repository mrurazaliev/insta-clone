'use client';

import { Check } from 'lucide-react';
import { useState } from 'react';
import type { Person } from '@/shared/api/search-api';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { FollowedPeople } from './followed-people';
import { cleanSearch, FoundPeople, longestSearch, PersonLine, personRow } from './found-people';

type Props = {
  picked: string | null;
  // nothing when the text has changed: who was picked may not be in the list any more
  onPick: (username: string | null) => void;
};

// Those whom the person follows, or finds by the username or the name; one of them can be picked.
export function PersonSearch({ picked, onPick }: Props) {
  const t = useT();
  const [typed, setTyped] = useState('');

  const search = cleanSearch(typed);

  const row = (person: Person) => {
    const isPicked = person.username === picked;
    return (
      <button
        type="button"
        aria-pressed={isPicked}
        onClick={() => onPick(person.username)}
        onKeyDown={(event) => {
          // Enter on the person who is picked already goes on
          if (event.key !== 'Enter' || !isPicked) return;
          event.preventDefault();
          event.currentTarget.form?.requestSubmit();
        }}
        className={personRow}
      >
        <PersonLine person={person} />
        <span
          className={cn(
            'flex size-5 shrink-0 items-center justify-center rounded-full border',
            isPicked && 'border-primary bg-primary text-primary-foreground',
          )}
        >
          {isPicked && <Check aria-hidden className="size-3.5" />}
        </span>
      </button>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <label className="flex h-12 shrink-0 items-center gap-3 border-b px-4 font-semibold">
        {t('chat.to')}
        <input
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
            onPick(null);
          }}
          placeholder={t('chat.toSearch')}
          maxLength={longestSearch}
          autoFocus
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent text-base font-normal outline-none placeholder:text-muted-foreground"
        />
      </label>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-1">
        {search ? <FoundPeople text={search}>{row}</FoundPeople> : <FollowedPeople>{row}</FollowedPeople>}
      </div>
    </div>
  );
}
