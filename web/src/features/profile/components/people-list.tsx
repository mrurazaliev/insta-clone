'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { Avatar } from '@/shared/ui/avatar';
import { LoadError } from '@/shared/ui/load-error';
import { Spinner } from '@/shared/ui/spinner';
import type { Person } from '../api';

type Request = {
  error?: unknown;
  isError: boolean;
  isFetching: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  hasNextPage: boolean;
  fetchNextPage: () => unknown;
  refetch: () => unknown;
};

// `children` are the buttons beside a person.
type Props = { request: Request; people: Person[]; children?: (person: Person) => React.ReactNode };

// People one under another. The next part loads by itself; an error does not take away those already shown.
export function PeopleList({ request, people, children }: Props) {
  const { error, isError, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage, refetch } = request;
  const { list, furthest } = useFurthestSeen<HTMLUListElement>(people);

  const wantsMore = hasNextPage && furthest >= people.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  return (
    <>
      <ul ref={list} className="flex flex-col">
        {people.map((person) => (
          <li key={person.username} className="flex flex-wrap items-center justify-end gap-x-2">
            <Link
              href={`/${person.username}`}
              prefetch={false}
              className="flex min-w-40 flex-1 items-center gap-3 rounded-lg p-2 hover:bg-muted"
            >
              <Avatar username={person.username} link={person.avatar} className="size-11" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-semibold">{person.username}</span>
                {person.name && <span className="truncate text-sm text-muted-foreground">{person.name}</span>}
              </span>
            </Link>
            {children?.(person)}
          </li>
        ))}
      </ul>
      {isFetchingNextPage && <Spinner className="mx-auto my-1.5" />}
      {isError && !isFetching && (
        <LoadError error={error} onRetry={isFetchNextPageError ? fetchNextPage : refetch} className="min-h-0 py-6" />
      )}
    </>
  );
}
