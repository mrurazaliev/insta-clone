'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ExploreGrid } from '@/features/explore/components/explore-grid';
import { useT } from '@/shared/lib/i18n/use-t';
import { TextField } from '@/shared/ui/text-field';
import { Found } from './found';

// not every letter of a name that is typed quickly is a request
const pause = 300;
const longest = 64;

// Without a text it shows Explore. The text is kept in the address, so «Back» from a profile finds it again.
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
    <div className="mx-auto flex max-w-4xl flex-col gap-6 py-6">
      <div className="mx-auto w-full max-w-xl px-4">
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
      </div>
      {text && asked ? <Found text={asked} /> : <ExploreGrid />}
    </div>
  );
}
