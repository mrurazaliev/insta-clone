'use client';

import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import { FollowRequests } from '@/features/profile/components/follow-requests';
import { useGetAccountQuery } from '@/shared/api/account-api';
import { useT } from '@/shared/lib/i18n/use-t';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { useTabHidden } from '@/shared/lib/use-tab-hidden';
import { EmptyState } from '@/shared/ui/empty-state';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Spinner } from '@/shared/ui/spinner';
import { useGetNotificationsInfiniteQuery, useMarkSeenMutation, useNewNotifications, type Notification } from '../api';
import { NotificationRow } from './notification-row';

// Who asks to follow me, and below everything others have done, the newest first. While it is on the screen, new ones come by themselves.
export function NotificationsList() {
  const account = useGetAccountQuery();
  return (
    <LoadState request={account}>
      {({ username }) => (
        <FollowRequests>
          <List me={username} />
        </FollowRequests>
      )}
    </LoadState>
  );
}

function List({ me }: { me: string }) {
  const t = useT();
  const list = useGetNotificationsInfiniteQuery();
  const { data, error, isError, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage, refetch } = list;
  const notifications = useMemo(() => onceEach(data?.pages.flatMap((part) => part.notifications) ?? []), [data]);
  const { list: rows, furthest } = useFurthestSeen<HTMLUListElement>(notifications);
  const hidden = useTabHidden();
  const [markSeen] = useMarkSeenMutation();

  // what was new when the section was opened stays marked while it is open
  const seenTo = data?.pages[0]?.seenTo;
  const [seenBefore, setSeenBefore] = useState(seenTo);
  if (seenBefore === undefined && seenTo !== undefined) setSeenBefore(seenTo);

  // only what has been loaded and shown is seen
  const newest = notifications[0]?.createdAt;
  useEffect(() => {
    if (newest && !hidden) void markSeen(newest);
  }, [newest, hidden, markSeen]);

  const newOnes = useNewNotifications();
  const loadNew = useEffectEvent(() => {
    if (data && !isFetching) void refetch();
  });
  useEffect(() => {
    if (newOnes > 0 && !hidden) loadNew();
  }, [newOnes, hidden]);

  const wantsMore = hasNextPage && furthest >= notifications.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  // an error does not take away what is already shown
  return (
    <LoadState request={{ ...list, isError: isError && !data }}>
      {() =>
        notifications.length === 0 ? (
          <EmptyState text={t('empty.notifications.text')} action={t('empty.notifications.action')} href="/search" />
        ) : (
          <div className="flex flex-col px-2 pb-6">
            <ul ref={rows} className="flex flex-col">
              {notifications.map((notification) => (
                <NotificationRow
                  key={notification.key}
                  notification={notification}
                  me={me}
                  isNew={!seenBefore || notification.createdAt > seenBefore}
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
