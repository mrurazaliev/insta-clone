'use client';

import { useEffect, useMemo } from 'react';
import { useFurthestSeen } from '@/features/posts/use-furthest-seen';
import { useT } from '@/shared/lib/i18n/use-t';
import { EmptyState } from '@/shared/ui/empty-state';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Skeleton } from '@/shared/ui/skeleton';
import { useGetGridInfiniteQuery, type Profile } from '../api';
import { GridPhoto } from './grid-photo';

export function PostGrid({ profile: { username, mine } }: { profile: Profile }) {
  const t = useT();
  const grid = useGetGridInfiniteQuery(username);
  const { data, error, isError, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage, refetch } = grid;
  const posts = useMemo(() => data?.pages.flatMap((part) => part.posts) ?? [], [data]);
  const { list, furthest } = useFurthestSeen<HTMLDivElement>(posts);

  const wantsMore = hasNextPage && furthest >= posts.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  const empty = mine ? (
    <EmptyState text={t('empty.profile.text')} action={t('empty.profile.action')} href="/search" />
  ) : (
    <p className="px-4 py-16 text-center text-muted-foreground">{t('profile.empty')}</p>
  );

  // an error does not take away the photos that are already shown
  return (
    <LoadState request={{ ...grid, isError: isError && !data }}>
      {() =>
        posts.length === 0 ? (
          empty
        ) : (
          <>
            <div ref={list} className="grid grid-cols-3 gap-1">
              {posts.map((post) => (
                <GridPhoto key={post.id} post={post} username={username} renew={refetch} />
              ))}
            </div>
            {isFetchingNextPage && <Skeleton className="mt-1 h-32 w-full" />}
            {isError && !isFetching && (
              <LoadError error={error} onRetry={isFetchNextPageError ? fetchNextPage : refetch} className="min-h-0 py-10" />
            )}
          </>
        )
      }
    </LoadState>
  );
}