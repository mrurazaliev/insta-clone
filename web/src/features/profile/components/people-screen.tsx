'use client';

import Link from 'next/link';
import { useEffect, useMemo } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { Avatar } from '@/shared/ui/avatar';
import { EmptyState } from '@/shared/ui/empty-state';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Spinner } from '@/shared/ui/spinner';
import { useGetPeopleInfiniteQuery, type Side } from '../api';

// The followers of a person, or those the person follows.
export function PeopleScreen({ username, side }: { username: string; side: Side }) {
  const t = useT();
  const list = useGetPeopleInfiniteQuery({ username, side });
  const { data, error, isError, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage, refetch } = list;
  const people = useMemo(() => data?.pages.flatMap((part) => part.people) ?? [], [data]);
  const { list: rows, furthest } = useFurthestSeen<HTMLUListElement>(people);

  const wantsMore = hasNextPage && furthest >= people.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  if (!data && !isFetching && errorData(error).code === 'not_found') {
    return <EmptyState text={t('error.notFound')} action={t('action.home')} href="/" />;
  }

  // an error does not take away the people that are already shown
  return (
    <LoadState request={{ ...list, isError: isError && !data }}>
      {() => (
        <div className="mx-auto flex max-w-md flex-col gap-4 px-4 py-6">
          <div>
            <Link href={`/${username}`} className="text-sm break-words text-muted-foreground hover:underline">
              {username}
            </Link>
            <h1 className="text-xl font-semibold">{t(`profile.${side}`)}</h1>
          </div>
          {people.length === 0 && (
            <p className="py-16 text-center text-muted-foreground">
              {t(side === 'followers' ? 'profile.noFollowers' : 'profile.noFollowing')}
            </p>
          )}
          <ul ref={rows} className="flex flex-col">
            {people.map((person) => (
              <li key={person.username}>
                <Link href={`/${person.username}`} prefetch={false} className="flex items-center gap-3 rounded-lg p-2 hover:bg-muted">
                  <Avatar username={person.username} link={person.avatar} className="size-11" />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-semibold">{person.username}</span>
                    {person.name && <span className="truncate text-sm text-muted-foreground">{person.name}</span>}
                  </span>
                </Link>
              </li>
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