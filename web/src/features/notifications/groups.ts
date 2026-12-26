import type { Notification } from './api';

export type Group = 'today' | 'yesterday' | 'week' | 'month' | 'earlier';

// By the calendar of the person: yesterday ends at midnight and not 24 hours ago.
export function groupOf(createdAt: Date, now: Date): Group {
  const dayAgo = (days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  if (createdAt >= dayAgo(0)) return 'today';
  if (createdAt >= dayAgo(1)) return 'yesterday';
  if (createdAt >= dayAgo(6)) return 'week';
  if (createdAt >= dayAgo(29)) return 'month';
  return 'earlier';
}

// The first row of each group gets its name, the list goes from the newest to the oldest.
export function withGroups(list: Notification[], now: Date) {
  const groups = list.map(({ createdAt }) => groupOf(new Date(createdAt), now));
  return list.map((notification, i) => ({ notification, starts: groups[i] === groups[i - 1] ? undefined : groups[i] }));
}
