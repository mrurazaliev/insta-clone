'use client';

import { useEffect, useMemo } from 'react';
import { GridPhoto } from '@/features/profile/components/grid-photo';
import { useT } from '@/shared/lib/i18n/use-t';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { EmptyState } from '@/shared/ui/empty-state';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Spinner } from '@/shared/ui/spinner';
import { useGetExploreInfiniteQuery } from '../api';

// New posts of people whom the viewer does not follow.
export function ExploreScreen() {
  const t = useT();
  const explore = useGetExploreInfiniteQuery();
  const { data, error, isError, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage, refetch } = explore;
  const posts = useMemo(() => data?.pages.flatMap((part) => part.posts) ?? [], [data]);
  const { list, furthest } = useFurthestSeen<HTMLDivElement>(posts);

  const wantsMore = hasNextPage && furthest >= posts.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  // an error does not take away the photos that are already shown
  return (
    <LoadState request={{ ...explore, isError: isError && !data }}>
      {() =>
        posts.length === 0 ? (
          <EmptyState text={t('empty.explore.text')} action={t('empty.explore.action')} href="/reels" />
        ) : (
          <div className="mx-auto max-w-4xl md:py-6">
            <div ref={list} className="grid grid-cols-3 gap-1">
              {posts.map((post) => (
                <GridPhoto key={post.id} post={post} username={post.author} renew={refetch} />
              ))}
            </div>
            {isFetchingNextPage && <Spinner className="mx-auto mt-13 mb-12" />}
            {isError && !isFetching && (
              <LoadError error={error} onRetry={isFetchNextPageError ? fetchNextPage : refetch} className="min-h-0 py-10" />
            )}
          </div>
        )
      }
    </LoadState>
  );
}
