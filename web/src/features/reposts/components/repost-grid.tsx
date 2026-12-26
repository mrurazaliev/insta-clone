'use client';

import { useEffect, useMemo } from 'react';
import { GridPhoto } from '@/features/profile/components/grid-photo';
import { useT } from '@/shared/lib/i18n/use-t';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Spinner } from '@/shared/ui/spinner';
import { useGetRepostsInfiniteQuery } from '../api';

// What a person has reposted, the newest repost first.
export function RepostGrid({ username }: { username: string }) {
  const t = useT();
  const reposts = useGetRepostsInfiniteQuery(username);
  const { data, error, isError, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage, refetch } = reposts;
  const posts = useMemo(() => data?.pages.flatMap((part) => part.posts) ?? [], [data]);
  const { list, furthest } = useFurthestSeen<HTMLDivElement>(posts);

  const wantsMore = hasNextPage && furthest >= posts.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  // an error does not take away the photos that are already shown
  return (
    <LoadState request={{ ...reposts, isError: isError && !data }}>
      {() =>
        posts.length === 0 ? (
          <p className="px-4 py-16 text-center text-muted-foreground">{t('repost.none')}</p>
        ) : (
          <>
            <div ref={list} className="grid grid-cols-3 gap-1">
              {posts.map((post) => (
                <GridPhoto key={post.id} post={post} username={post.author} renew={refetch} />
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
