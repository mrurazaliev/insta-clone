'use client';

import { ChevronLeft, Search, X } from 'lucide-react';
import { useRef } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';

type Props = { value: string; onChange: (value: string) => void; maxLength: number };

const button = 'flex shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring';

// The round field. While it has a text, the arrow leaves the search and the cross only clears the field.
export function SearchField({ value, onChange, maxLength }: Props) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);

  return (
    <div className="flex items-center gap-2">
      {value && (
        <button type="button" aria-label={t('menu.back')} onClick={() => onChange('')} className={`${button} -ml-2 size-11 hover:bg-muted`}>
          <ChevronLeft aria-hidden className="size-7" />
        </button>
      )}
      <div role="search" className="flex h-12 min-w-0 flex-1 items-center rounded-full bg-muted pr-0.5 pl-4 focus-within:ring-2 focus-within:ring-ring">
        <Search aria-hidden className="size-5 shrink-0 text-muted-foreground" />
        <input
          ref={input}
          type="search"
          aria-label={t('nav.search')}
          placeholder={t('nav.search')}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={maxLength}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          // the browser's own cross would stand beside ours
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-base outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
        />
        {value && (
          <button
            type="button"
            aria-label={t('search.clear')}
            onClick={() => {
              onChange('');
              input.current?.focus();
            }}
            className={`${button} size-11`}
          >
            <span className="flex size-5 items-center justify-center rounded-full bg-muted-foreground text-muted">
              <X aria-hidden className="size-3.5" strokeWidth={3} />
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
