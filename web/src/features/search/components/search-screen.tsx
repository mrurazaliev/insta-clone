'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ExploreGrid } from '@/features/explore/components/explore-grid';
import { Found } from './found';
import { SearchField } from './search-field';

// not every letter of a name that is typed quickly is a request
const pause = 300;
const longest = 64;

// Without a text it shows Explore. The text is kept in the address, so «Back» from a profile finds it again.
export function SearchScreen() {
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
    <div className="mx-auto flex max-w-240 flex-col gap-6 py-4">
      <div className="mx-auto w-full max-w-xl px-4">
        <SearchField value={typed} onChange={setTyped} maxLength={longest} />
      </div>
      {text && asked ? <Found text={asked} /> : <ExploreGrid />}
    </div>
  );
}
