'use client';

import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useGetAccountQuery } from '@/shared/api/account-api';
import { useT } from '@/shared/lib/i18n/use-t';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { Spinner } from '@/shared/ui/spinner';
import { useGetHighlightsInfiniteQuery, type HighlightRowItem } from '../api';
import { NewHighlight } from './new-highlight';

// Circles with a cover and a name. The profile does not place this row in this change.
export function HighlightsRow({ author }: { author: string }) {
  const t = useT();
  const list = useGetHighlightsInfiniteQuery(author);
  const mine = useGetAccountQuery().data?.username === author;
  const items = useMemo(() => list.data?.pages.flatMap((part) => part.highlights) ?? [], [list.data]);
  const { list: row, furthest } = useFurthestSeen<HTMLUListElement>(items);
  const [creating, setCreating] = useState(false);

  const wantsMore = list.hasNextPage && furthest >= items.length - 1 && !list.isFetching && !list.isError;
  useEffect(() => {
    if (wantsMore) void list.fetchNextPage();
  }, [wantsMore, list]);

  if (list.isError && !list.data) {
    return (
      <p className="px-4 py-3 text-sm text-muted-foreground">
        {t('highlights.unavailable')}{' '}
        <button type="button" className="font-semibold underline" onClick={() => void list.refetch()}>
          {t('action.retry')}
        </button>
      </p>
    );
  }

  if (!list.data) {
    return (
      <div className="flex h-28 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (items.length === 0 && !mine) return <p className="px-4 py-6 text-center text-muted-foreground">{t('highlights.empty')}</p>;

  return (
    <section aria-label={t('highlights.title')} className="w-full">
      <ul ref={row} className="flex items-center gap-2 overflow-x-auto px-3 py-3 [scrollbar-width:thin]">
        {mine && (
          <li>
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="flex w-19 flex-col items-center gap-1 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex size-16 items-center justify-center rounded-full border-2 border-dashed">
                <Plus aria-hidden className="size-7" />
              </span>
              <span className="w-full truncate text-center text-xs">{t('highlights.new')}</span>
            </button>
          </li>
        )}
        {items.map((item) => (
          <li key={item.id}>
            <HighlightCircle item={item} />
          </li>
        ))}
        {list.isFetchingNextPage && (
          <li className="px-2">
            <Spinner />
          </li>
        )}
      </ul>
      {items.length === 0 && mine && <p className="px-4 pb-3 text-center text-sm text-muted-foreground">{t('highlights.empty')}</p>}
      {creating && <NewHighlight onClose={() => setCreating(false)} />}
    </section>
  );
}

function HighlightCircle({ item }: { item: HighlightRowItem }) {
  return (
    <Link href={`/highlights/${item.id}`} className="flex w-19 flex-col items-center gap-1 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="block size-16 overflow-hidden rounded-full bg-muted">
        {item.cover?.picture && (
          // eslint-disable-next-line @next/next/no-img-element -- a private link that changes
          <img src={item.cover.picture} alt="" className="size-full object-cover" />
        )}
      </span>
      <span className="w-full truncate text-center text-xs">{item.name}</span>
    </Link>
  );
}
