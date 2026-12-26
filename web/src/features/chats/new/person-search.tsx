'use client';

import { Check } from 'lucide-react';
import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { TextField } from '@/shared/ui/text-field';
import { cleanSearch, FoundPeople, longestSearch, PersonLine, personRow } from './found-people';

type Props = {
  picked: string | null;
  // nothing when the text has changed: who was picked may not be in the list any more
  onPick: (username: string | null) => void;
};

// Finds people by the username or the name, one of them can be picked.
export function PersonSearch({ picked, onPick }: Props) {
  const t = useT();
  const [typed, setTyped] = useState('');

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 p-4 pb-0">
      <TextField
        label={t('chat.to')}
        value={typed}
        onChange={(event) => {
          setTyped(event.target.value);
          onPick(null);
        }}
        maxLength={longestSearch}
        autoFocus
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <FoundPeople text={cleanSearch(typed)}>
          {(person) => {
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
          }}
        </FoundPeople>
      </div>
    </div>
  );
}
