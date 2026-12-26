'use client';

import { useEffect, useMemo } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Spinner } from '@/shared/ui/spinner';
import { useGetCloseFriendsInfiniteQuery } from '../api';
import { CloseFriendRow } from './close-friend-row';

// Who sees my Instants for close friends. An error does not take away the people that are already shown.
export function CloseFriends() {
  const t = useT();
  const list = useGetCloseFriendsInfiniteQuery();
  const { data, error, isError, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage, refetch } = list;
  const people = useMemo(() => data?.pages.flatMap((part) => part.people) ?? [], [data]);
  const { list: rows, furthest } = useFurthestSeen<HTMLUListElement>(people);

  const wantsMore = hasNextPage && furthest >= people.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  return (
    <LoadState request={{ ...list, isError: isError && !data }}>
      {() => (
        <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-6">
          <div>
            <h1 className="text-xl font-semibold">{t('instant.close')}</h1>
            <p className="text-sm text-muted-foreground">{t('instant.closeHint')}</p>
          </div>
          {people.length === 0 && <p className="py-16 text-center text-muted-foreground">{t('profile.noFollowers')}</p>}
          <ul ref={rows} className="flex flex-col">
            {people.map((person) => (
              <CloseFriendRow key={person.username} {...person} />
            ))}
          </ul>
          {isFetchingNextPage && <Spinner className="mx-auto my-1.5" />}
          {isError && !isFetching && (
            <LoadError error={error} onRetry={isFetchNextPageError ? fetchNextPage : refetch} className="min-h-0 py-6" />
          )}
        </div>
      )}
    </LoadState>
  );
}
