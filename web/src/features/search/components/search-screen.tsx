'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { SectionScreen } from '@/shared/ui/section-screen';
import { TextField } from '@/shared/ui/text-field';
import { FoundPeople } from './found-people';

// not every letter of a name that is typed quickly is a request
const pause = 300;
const longest = 64;

// The text is kept in the address, so «Back» from a profile finds it again.
export function SearchScreen() {
  const t = useT();
  const params = useSearchParams();
  const [typed, setTyped] = useState(() => (params.get('q') ?? '').slice(0, longest));
  // people are used to «@» before a username
  const text = typed.trim().replace(/^@/, '').trim();
  const [asked, setAsked] = useState(text);

  useEffect(() => {
    if (text === asked) return;
    const timer = setTimeout(() => {
      setAsked(text);
      window.history.replaceState(null, '', text ? `/search?q=${encodeURIComponent(text)}` : '/search');
    }, pause);
    return () => clearTimeout(timer);
  }, [text, asked]);

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 px-4 py-6">
      <TextField
        type="search"
        label={t('nav.search')}
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        maxLength={longest}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
      />
      {text && asked ? <FoundPeople text={asked} /> : <SectionScreen section="search" />}
    </div>
  );
}
