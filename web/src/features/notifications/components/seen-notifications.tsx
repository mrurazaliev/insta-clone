'use client';

import { useEffect, useEffectEvent } from 'react';
import { useTabHidden } from '@/shared/lib/use-tab-hidden';
import { useGetNotificationsInfiniteQuery, useMarkSeenMutation, useNewNotifications } from '../api';

// The open section sees all notifications, even while a filter shows only some of them (034-AC7).
export function SeenNotifications({ onNewest }: { onNewest: (createdAt: string) => void }) {
  const { data, isFetching, refetch } = useGetNotificationsInfiniteQuery('all');
  const [markSeen] = useMarkSeenMutation();
  const hidden = useTabHidden();
  const newest = data?.pages[0]?.notifications[0]?.createdAt;

  useEffect(() => {
    if (!newest) return;
    onNewest(newest);
    if (!hidden) void markSeen(newest);
  }, [newest, hidden, markSeen, onNewest]);

  const newOnes = useNewNotifications();
  const loadNew = useEffectEvent(() => {
    if (data && !isFetching) void refetch();
  });
  useEffect(() => {
    if (newOnes > 0 && !hidden) loadNew();
  }, [newOnes, hidden]);

  return null;
}
