'use client';

import { useEffect, useMemo } from 'react';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { cn } from '@/shared/lib/utils';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Spinner } from '@/shared/ui/spinner';
import type { GridPost } from '../api';
import { GridPhoto } from './grid-photo';

type Props = {
  // the infinite query with the parts of the grid
  grid: {
    data?: { pages: { posts: (GridPost & { author?: string })[] }[] };
    error?: unknown;
    isError: boolean;
    isFetching: boolean;
    isFetchingNextPage: boolean;
    isFetchNextPageError: boolean;
    hasNextPage: boolean;
    fetchNextPage: () => unknown;
    refetch: () => PromiseLike<unknown>;
  };
  // whose posts they are, when all are of one person
  username?: string;
  // tall tiles close together, as in Explore
  tall?: boolean;
  // what stands there without posts
  empty: React.ReactNode;
};

// A grid of three photos in a row. The next part loads by itself.
export function PhotoGrid({ grid, username = '', tall = false, empty }: Props) {
  const { data, error, isError, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage, refetch } = grid;
  const posts = useMemo(() => data?.pages.flatMap((part) => part.posts) ?? [], [data]);
  const { list, furthest } = useFurthestSeen<HTMLDivElement>(posts);

  const wantsMore = hasNextPage && furthest >= posts.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  // an error does not take away the photos that are already shown
  return (
    <LoadState request={{ ...grid, isError: isError && !data }}>
      {() =>
        posts.length === 0 ? (
          empty
        ) : (
          <>
            <div ref={list} className={cn('grid grid-cols-3', tall ? 'gap-px' : 'gap-1')}>
              {posts.map((post) => (
                <GridPhoto key={post.id} post={post} username={post.author ?? username} renew={refetch} tall={tall} />
              ))}
            </div>
            {isFetchingNextPage && <Spinner className="mx-auto mt-13 mb-12" />}
            {isError && !isFetching && (
              <LoadError error={error} onRetry={isFetchNextPageError ? fetchNextPage : refetch} className="min-h-0 py-10" />
            )}
          </>
        )
      }
    </LoadState>
  );
}
