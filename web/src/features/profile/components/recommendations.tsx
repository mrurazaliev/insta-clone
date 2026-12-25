'use client';

import Link from 'next/link';
import { useId } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';
import { LoadError } from '@/shared/ui/load-error';
import { Skeleton } from '@/shared/ui/skeleton';
import { useGetProfileQuery, useGetRecommendationsQuery } from '../api';
import { Avatar } from './avatar';
import { FollowButton } from './follow-button';

// Asked for once while the page is open: a person who was just followed keeps the place (019-AC3).
const once = { refetchOnReconnect: false };

// Popular people on Home: beside the feed from xl (1280 px), above it for those who follow nobody.
export function Recommendations({ className }: { className?: string }) {
  const t = useT();
  const id = useId();
  const { data: people, error, isError, isFetching, refetch } = useGetRecommendationsQuery(undefined, once);
  const me = useGetProfileQuery(undefined, once);
  // an answer kept from an earlier visit can be out of date
  const followsNobody = !me.isFetching && me.data?.following === 0;

  if (people?.length === 0) return null;

  return (
    <section aria-labelledby={id} className={cn('flex-col gap-3 px-3 py-4 xl:flex', followsNobody ? 'flex' : 'hidden', className)}>
      <h2 id={id} className="text-sm font-semibold text-muted-foreground">
        {t('recommendations.title')}
      </h2>
      {people && (
        <ul className="flex flex-col gap-3">
          {people.map(({ username, name, avatar, followed = false }) => (
            <li key={username} className="flex items-center gap-2">
              <Link
                id={`${id}-${username}`}
                href={`/${username}`}
                prefetch={false}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-lg hover:underline"
              >
                <Avatar username={username} link={avatar} className="size-11" />
                <span className="flex min-w-0 flex-col text-sm">
                  <span className="truncate font-semibold">{username}</span>
                  {name && <span className="truncate text-muted-foreground">{name}</span>}
                </span>
              </Link>
              <div className="max-w-36 shrink-0">
                <FollowButton profile={{ username, followed }} describedBy={`${id}-${username}`} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {!people && isFetching && (
        // the feed already says that the page is loading
        <div aria-hidden className="flex flex-col gap-3">
          {[1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-11 w-full" />
          ))}
        </div>
      )}
      {!people && isError && !isFetching && <LoadError error={error} onRetry={refetch} className="min-h-0 py-4" />}
    </section>
  );
}
