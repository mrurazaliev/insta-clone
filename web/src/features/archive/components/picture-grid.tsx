'use client';

import { useEffect } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Spinner } from '@/shared/ui/spinner';
import type { ArchivePost, ArchiveReel, ArchiveStory } from '../api';
import { ArchivePicture } from './archive-picture';

type GridItem = ArchiveStory | ArchivePost | ArchiveReel;
type GridList = {
  data?: unknown;
  error?: unknown;
  isError: boolean;
  isFetching: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  hasNextPage: boolean;
  fetchNextPage: () => unknown;
  refetch: () => PromiseLike<unknown>;
};

export function PictureGrid<T extends GridItem>({
  items,
  list,
  picture,
  onOpen,
  extra,
  label,
}: {
  items: T[];
  list: GridList;
  picture: (item: T) => string;
  onOpen: (id: string) => void;
  extra?: (item: T) => React.ReactNode;
  label?: (item: T) => string;
}) {
  const t = useT();
  const { data, error, isError, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage, refetch } = list;
  const { list: grid, furthest } = useFurthestSeen<HTMLDivElement>(items);
  const wantsMore = hasNextPage && furthest >= items.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  return (
    <LoadState request={{ data, error, isError: isError && !data, isFetching, refetch }}>
      {() =>
        items.length === 0 ? (
          <p className="px-4 py-16 text-center text-muted-foreground">{t('archive.empty')}</p>
        ) : (
          <>
            <div ref={grid} className="grid grid-cols-3 gap-1">
              {items.map((item) => (
                <ArchivePicture key={item.id} src={picture(item)} alt={label?.(item) ?? ''} onOpen={() => onOpen(item.id)} renew={refetch}>
                  {extra?.(item)}
                </ArchivePicture>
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
