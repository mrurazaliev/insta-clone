'use client';

import { useEffect, useMemo } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { useWaking } from '@/shared/lib/use-waking';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Message } from '@/shared/ui/message';
import { Spinner } from '@/shared/ui/spinner';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useGetFeedInfiniteQuery } from '../api';
import { CreateButton } from '../create/create-button';
import { PostCard } from './post-card';

// Posts of everybody on Home. The next part is asked for at the third post from the end.
export function Feed() {
  const t = useT();
  const feed = useGetFeedInfiniteQuery();
  const { data, isError, isFetching, hasNextPage, fetchNextPage } = feed;
  // a post can come again after its author was followed or unfollowed between two parts
  const posts = useMemo(() => {
    const all = data?.pages.flatMap((part) => part.posts) ?? [];
    return all.filter(({ id }, index) => all.findIndex((post) => post.id === id) === index);
  }, [data]);
  const { list, furthest } = useFurthestSeen<HTMLDivElement>(posts);

  const wantsMore = hasNextPage && furthest >= posts.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  // an error does not take away the posts that are already shown (005-AC40)
  return (
    <LoadState request={{ ...feed, isError: isError && !data }}>
      {() =>
        // all shown posts can be deleted while the next part is on its way
        posts.length === 0 && !hasNextPage ? (
          <Message text={t('empty.home.text')}>
            <CreateButton />
          </Message>
        ) : (
          <div className="mx-auto max-w-feed md:py-6">
            <div ref={list} className="flex flex-col divide-y">
              {posts.map((post, index) => (
                <PostCard key={post.id} post={post} near={index <= furthest ? 'seen' : index === furthest + 1 ? 'next' : 'far'} folded />
              ))}
            </div>
            <FeedEnd feed={feed} />
          </div>
        )
      }
    </LoadState>
  );
}

// What stands under the last post: the next part on its way, its error, or the end.
function FeedEnd({ feed }: { feed: ReturnType<typeof useGetFeedInfiniteQuery> }) {
  const t = useT();
  const { error, isError, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage, refetch } = feed;
  const waking = useWaking(isFetchingNextPage);

  if (waking) return <WakingMessage className="px-4 py-10" />;

  if (isFetchingNextPage) {
    return (
      <div className="flex h-80 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (isError && !isFetching) {
    return <LoadError error={error} onRetry={isFetchNextPageError ? fetchNextPage : refetch} className="min-h-0 py-10" />;
  }

  if (!hasNextPage) return <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t('feed.end')}</p>;

  return null;
}
