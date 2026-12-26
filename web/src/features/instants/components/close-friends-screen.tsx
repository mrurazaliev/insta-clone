'use client';

import Link from 'next/link';
import { useEffect, useMemo } from 'react';
import { useGetProfileQuery } from '@/features/profile/api';
import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { EmptyState } from '@/shared/ui/empty-state';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Spinner } from '@/shared/ui/spinner';
import { useGetCloseFriendsInfiniteQuery } from '../api';
import { CloseFriendRow } from './close-friend-row';

// Only the owner has this page: for another name there is nothing to say (015-AC3).
export function CloseFriendsScreen({ username }: { username: string }) {
  const t = useT();
  const profile = useGetProfileQuery(username);
  const nothing = <EmptyState text={t('error.notFound')} action={t('action.home')} href="/" />;

  if (!profile.data && !profile.isFetching && errorData(profile.error).code === 'not_found') return nothing;
  return (
    <LoadState request={{ ...profile, isError: profile.isError && !profile.data }}>
      {({ mine }) => (mine ? <CloseFriends username={username} /> : nothing)}
    </LoadState>
  );
}

function CloseFriends({ username }: { username: string }) {
  const t = useT();
  const list = useGetCloseFriendsInfiniteQuery();
  const { data, error, isError, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage, refetch } = list;
  const people = useMemo(() => data?.pages.flatMap((part) => part.people) ?? [], [data]);
  const { list: rows, furthest } = useFurthestSeen<HTMLUListElement>(people);

  const wantsMore = hasNextPage && furthest >= people.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  // an error does not take away the people that are already shown
  return (
    <LoadState request={{ ...list, isError: isError && !data }}>
      {() => (
        <div className="mx-auto flex max-w-md flex-col gap-4 px-4 py-6">
          <div>
            <Link href={`/${username}`} className="text-sm break-words text-muted-foreground hover:underline">
              {username}
            </Link>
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
