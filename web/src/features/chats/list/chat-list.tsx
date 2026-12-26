'use client';

import { useEffect, useMemo } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { useWaking } from '@/shared/lib/use-waking';
import { EmptyState } from '@/shared/ui/empty-state';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Spinner } from '@/shared/ui/spinner';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useGetChatsInfiniteQuery, type ChatInList } from '../api';
import { useOnNews } from '../use-news';
import { ChatRow } from './chat-row';

type Props = {
  // the requests of strangers instead of the chats
  requests?: boolean;
  // opens a chat in another way than by its page
  onOpen?: (username: string) => void;
  // whose chat stands beside the list
  opened?: string | null;
  // what to show when there are no chats
  empty?: React.ReactNode;
};

// All chats of the person. The list reads itself again when something changes in any of them.
export function ChatList({ requests, onOpen, opened, empty }: Props) {
  const t = useT();
  const list = useGetChatsInfiniteQuery(requests ? 'requests' : 'chats');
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
          (empty ?? <EmptyState text={t('empty.messages.text')} action={t('empty.messages.action')} href="/search" />)
        ) : (
          <>
            <ul ref={rows}>
              {chats.map((chat) => (
                <li key={chat.username}>
                  <ChatRow chat={chat} now={new Date(list.fulfilledTimeStamp!)} isOpen={chat.username === opened} onOpen={onOpen} />
                </li>
              ))}
            </ul>
            {waking && <WakingMessage className="px-4 py-6" />}
            {isFetchingNextPage && !waking && <Spinner className="mx-auto my-4" />}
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
