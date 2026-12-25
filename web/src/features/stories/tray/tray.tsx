'use client';

import { Plus } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useGetAccountQuery } from '@/shared/api/account-api';
import { useT } from '@/shared/lib/i18n/use-t';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { Button } from '@/shared/ui/button';
import { Skeleton } from '@/shared/ui/skeleton';
import { authorsIn, storiesApi, useGetTrayInfiniteQuery, type TrayPart } from '../api';
import { useOpenStoryWindow } from '../create/create-story';
import { useOpenStories } from '../viewer/viewer-provider';
import { Circle } from './circle';

// The row of circles above the feed: one's own, then the authors of Stories not seen yet.
// Its height is the same while it loads, with an error and with circles (010-AC9).
export function Tray() {
  const t = useT();
  const { data } = storiesApi.endpoints.getTray.useInfiniteQueryState();
  // circles do not move under the hand: the order is new when Home is opened again
  const tray = useGetTrayInfiniteQuery(undefined, { refetchOnReconnect: !data });
  const failed = tray.isError && !tray.isFetching;

  return (
    <section aria-label={t('tray.label')} aria-busy={!data && !failed} className="mx-auto h-28 max-w-[630px]">
      {data ? <Circles parts={data.pages} tray={tray} /> : failed ? <TrayError onRetry={tray.refetch} /> : <Placeholder />}
    </section>
  );
}

type Props = { parts: TrayPart[]; tray: ReturnType<typeof useGetTrayInfiniteQuery> };

function Circles({ parts, tray }: Props) {
  const t = useT();
  const { isError, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage, refetch } = tray;
  const username = useGetAccountQuery().data?.username ?? '';
  const createStory = useOpenStoryWindow();
  const { own } = parts[0]!;
  const openOwn = useOpenStories(username, true);
  const authors = useMemo(() => authorsIn(parts), [parts]);
  const { list, furthest } = useFurthestSeen<HTMLUListElement>(authors);

  // the first circle is one's own, so the last author has this number
  const wantsMore = hasNextPage && furthest >= authors.length && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  return (
    <ul ref={list} className="flex h-full items-center gap-2 overflow-x-auto px-3 [scrollbar-width:thin]">
      <li className="relative shrink-0">
        {/* one's own Stories are asked for by the name, which can come after the row */}
        <Circle username={username} text={t('tray.own')} ring={own} onClick={own ? openOwn : createStory} disabled={own && !username} />
        <button
          type="button"
          aria-label={t('tray.create')}
          title={t('tray.create')}
          onClick={createStory}
          className="absolute top-12 right-0 flex size-6 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Plus aria-hidden className="size-4" />
        </button>
      </li>
      {authors.map((author) => (
        <li key={author} className="shrink-0">
          <AuthorCircle username={author} />
        </li>
      ))}
      {isFetchingNextPage && (
        <li className="shrink-0">
          <CirclePlaceholder />
        </li>
      )}
      {isError && !isFetching && (
        <li className="shrink-0">
          <TrayError onRetry={isFetchNextPageError ? fetchNextPage : refetch} />
        </li>
      )}
    </ul>
  );
}

function AuthorCircle({ username }: { username: string }) {
  const t = useT();
  const openStories = useOpenStories(username, true);

  return <Circle username={username} text={username} label={t('tray.author', { username })} ring onClick={openStories} />;
}

function TrayError({ onRetry }: { onRetry: () => void }) {
  const t = useT();

  return (
    <div role="alert" className="flex h-full flex-col items-center justify-center gap-2 px-3 text-sm">
      <p>{t('tray.failed')}</p>
      <Button onClick={onRetry}>{t('action.retry')}</Button>
    </div>
  );
}

const Placeholder = () => (
  <div className="flex h-full items-center gap-2 overflow-hidden px-3">
    {Array.from({ length: 8 }, (_, index) => (
      <CirclePlaceholder key={index} />
    ))}
  </div>
);

const CirclePlaceholder = () => (
  <div className="flex w-19 shrink-0 flex-col items-center gap-1">
    <Skeleton className="m-[3px] size-16 rounded-full" />
    <Skeleton className="h-4 w-12" />
  </div>
);
