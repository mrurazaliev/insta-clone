'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useLocale, useT } from '@/shared/lib/i18n/use-t';
import { timeAgo } from '@/shared/lib/time-ago';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Spinner } from '@/shared/ui/spinner';
import { useGetCommentedInfiniteQuery } from '../api';

// What I have commented, the last written first. A press opens the publication.
export function CommentedList() {
  const t = useT();
  const [locale] = useLocale();
  const [now] = useState(() => new Date());
  const list = useGetCommentedInfiniteQuery();
  const { data, error, isError, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage, refetch } = list;
  const comments = useMemo(() => data?.pages.flatMap((part) => part.comments) ?? [], [data]);
  const { list: rows, furthest } = useFurthestSeen<HTMLUListElement>(comments);

  const wantsMore = hasNextPage && furthest >= comments.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  return (
    <LoadState request={{ ...list, isError: isError && !data }}>
      {() =>
        comments.length === 0 ? (
          <p className="px-4 py-16 text-center text-muted-foreground">{t('activity.noComments')}</p>
        ) : (
          <>
            <ul ref={rows} className="flex flex-col">
              {comments.map(({ id, text, createdAt, post }) => (
                <li key={id}>
                  <Link href={`/p/${post.id}`} prefetch={false} className="flex items-center gap-3 px-4 py-3 hover:bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a private link that changes: Next.js cannot prepare it */}
                    <img
                      src={post.photo}
                      alt={post.alt || (post.isVideo ? t('story.video', { username: post.author }) : t('post.photo', { n: 1, total: post.photos, username: post.author }))}
                      className="size-14 shrink-0 object-cover"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block whitespace-pre-wrap wrap-anywhere">{text}</span>
                      <time dateTime={createdAt} title={new Date(createdAt).toLocaleString(locale)} className="text-xs text-muted-foreground">
                        {timeAgo(new Date(createdAt), now, locale)}
                      </time>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {isFetchingNextPage && <Spinner className="mx-auto my-6" />}
            {isError && !isFetching && <LoadError error={error} onRetry={isFetchNextPageError ? fetchNextPage : refetch} className="min-h-0 py-10" />}
          </>
        )
      }
    </LoadState>
  );
}
