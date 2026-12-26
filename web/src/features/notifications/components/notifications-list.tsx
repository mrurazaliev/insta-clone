'use client';

import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { FollowRequests } from '@/features/profile/components/follow-requests';
import { useGetAccountQuery } from '@/shared/api/account-api';
import { useT } from '@/shared/lib/i18n/use-t';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { useTabHidden } from '@/shared/lib/use-tab-hidden';
import { EmptyState } from '@/shared/ui/empty-state';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Spinner } from '@/shared/ui/spinner';
import { useGetNotificationsInfiniteQuery, type Filter, type Notification } from '../api';
import { withGroups } from '../groups';
import { Filters } from './filters';
import { NotificationRow } from './notification-row';
import { SeenNotifications } from './seen-notifications';

// Who asks to follow me, and below what others have done, everything or only what the filter names, the newest first.
// While it is on the screen, new ones come by themselves.
export function NotificationsList() {
  const account = useGetAccountQuery();
  const [filter, setFilter] = useState<Filter>('all');
  const [newest, setNewest] = useState<string>();
  // what was new when the section was opened stays marked while it is open, under every filter
  const [seenBefore, setSeenBefore] = useState<string | null>();

  return (
    <LoadState request={account}>
      {({ username }) => {
        const list = (
          <>
            <SeenNotifications onNewest={setNewest} />
            <List key={filter} me={username} filter={filter} newest={newest} seenBefore={seenBefore} onFirst={(seenTo) => setSeenBefore((before) => (before === undefined ? seenTo : before))} />
          </>
        );
        return (
          <>
            <Filters chosen={filter} onChoose={setFilter} />
            {filter === 'all' || filter === 'follows' ? <FollowRequests>{list}</FollowRequests> : list}
          </>
        );
      }}
    </LoadState>
  );
}

type Props = { me: string; filter: Filter; newest?: string; seenBefore?: string | null; onFirst: (seenTo: string | null) => void };

function List({ me, filter, newest, seenBefore, onFirst }: Props) {
  const t = useT();
  const list = useGetNotificationsInfiniteQuery(filter);
  const { data, error, isError, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage, refetch } = list;
  const notifications = useMemo(() => onceEach(data?.pages.flatMap((part) => part.notifications) ?? []), [data]);
  const { list: rows, furthest } = useFurthestSeen<HTMLUListElement>(notifications);
  const hidden = useTabHidden();

  const seenTo = data?.pages[0]?.seenTo;
  const tellFirst = useEffectEvent(onFirst);
  useEffect(() => {
    if (seenTo !== undefined) tellFirst(seenTo);
  }, [seenTo]);

  const refreshed = useRef(newest);
  // A fast mark-seen can clear the counter before this list sees it. Follow the full list instead,
  // and wait for an in-flight request to finish before asking for the newer rows.
  useEffect(() => {
    if (filter === 'all' || !newest || newest === refreshed.current || hidden || !data || isFetching) return;
    refreshed.current = newest;
    void refetch();
  }, [filter, newest, hidden, data, isFetching, refetch]);

  const wantsMore = hasNextPage && furthest >= notifications.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  // an error does not take away what is already shown
  return (
    <LoadState request={{ ...list, isError: isError && !data }}>
      {() =>
        notifications.length === 0 ? (
          filter === 'all' ? (
            <EmptyState text={t('empty.notifications.text')} action={t('empty.notifications.action')} href="/search" />
          ) : (
            <p className="px-4 py-16 text-center text-muted-foreground">{t('notification.nothing')}</p>
          )
        ) : (
          <div className="flex flex-col px-2 pb-6">
            <ul ref={rows} className="flex flex-col">
              {withGroups(notifications, new Date(list.fulfilledTimeStamp!)).map(({ notification, starts }) => (
                <NotificationRow
                  key={notification.key}
                  notification={notification}
                  starts={starts}
                  me={me}
                  isNew={seenBefore === null || (seenBefore !== undefined && notification.createdAt > seenBefore)}
                  now={new Date(list.fulfilledTimeStamp!)}
                />
              ))}
            </ul>
            {isFetchingNextPage && <Spinner className="mx-auto my-1.5" />}
            {/* a list that failed to read itself again says nothing: nobody asked for it */}
            {isFetchNextPageError && !isFetching && <LoadError error={error} onRetry={fetchNextPage} className="min-h-0 py-6" />}
          </div>
        )
      }
    </LoadState>
  );
}

// New ones move the rest down while the next part is on its way, and then a row comes twice.
const onceEach = (notifications: Notification[]) => [...new Map(notifications.map((one) => [one.key, one])).values()];
