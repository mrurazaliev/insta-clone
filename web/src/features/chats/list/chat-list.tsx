'use client';

import { useEffect, useMemo } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { useWaking } from '@/shared/lib/use-waking';
import { EmptyState } from '@/shared/ui/empty-state';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Skeleton } from '@/shared/ui/skeleton';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useGetChatsInfiniteQuery, type ChatInList } from '../api';
import { useOnNews } from '../use-news';
import { ChatRow } from './chat-row';

// All chats of the person. The list reads itself again when something changes in any of them.
export function ChatList() {
  const t = useT();
  const list = useGetChatsInfiniteQuery();
  const { data, error, isError, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage, refetch } = list;
  const chats = useMemo(() => onceEach(data?.pages.flatMap((part) => part.chats) ?? []), [data]);
  const { list: rows, furthest } = useFurthestSeen<HTMLUListElement>(chats);
  const waking = useWaking(isFetchingNextPage);

  useOnNews(async () => {
    // a list that is on its way may have been read before the change
    if (isFetching) return false;
    return !(await refetch()).isError;
  });

  const wantsMore = hasNextPage && furthest >= chats.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  return (
    <LoadState request={{ ...list, isError: isError && !data }}>
      {() =>
        chats.length === 0 ? (
          <EmptyState text={t('empty.messages.text')} action={t('empty.messages.action')} href="/search" />
        ) : (
          <>
            <ul ref={rows}>
              {chats.map((chat) => (
                <li key={chat.username}>
                  <ChatRow chat={chat} now={new Date(list.fulfilledTimeStamp!)} />
                </li>
              ))}
            </ul>
            {waking && <WakingMessage className="px-4 py-6" />}
            {isFetchingNextPage && !waking && (
              <div role="status" aria-label={t('loading')} className="px-4 py-3">
                <Skeleton className="h-11 w-full" />
              </div>
            )}
            {/* a list that failed to read itself again says nothing: nobody asked for it */}
            {isFetchNextPageError && !isFetching && <LoadError error={error} onRetry={fetchNextPage} className="min-h-0 py-6" />}
          </>
        )
      }
    </LoadState>
  );
}

// A chat can move up while the next part is on its way, and then it comes twice.
const onceEach = (chats: ChatInList[]) => [...new Map(chats.map((chat) => [chat.username, chat])).values()];
