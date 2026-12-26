'use client';

import Link from 'next/link';
import { useSearchPeopleQuery } from '@/shared/api/search-api';
import { useT } from '@/shared/lib/i18n/use-t';
import { Avatar } from '@/shared/ui/avatar';
import { LoadState } from '@/shared/ui/load-state';

export function FoundPeople({ text }: { text: string }) {
  const t = useT();
  const search = useSearchPeopleQuery(text);

  // `currentData` is the answer to this very text, never to an earlier one (007-AC4)
  return (
    <LoadState request={{ ...search, data: search.currentData }}>
      {({ people, more }) => (
        <>
          <ul className="flex flex-col">
            {people.map(({ username, name, avatar }) => (
              <li key={username}>
                <Link href={`/${username}`} prefetch={false} className="flex items-center gap-3 rounded-lg p-2 hover:bg-muted">
                  <Avatar username={username} link={avatar} className="size-11" />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-semibold">{username}</span>
                    {name && <span className="truncate text-sm text-muted-foreground">{name}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p role="status" className="text-center text-sm text-muted-foreground">
            {people.length === 0 && t('search.nobody')}
            {more && t('search.more', { n: people.length })}
          </p>
        </>
      )}
    </LoadState>
  );
}
