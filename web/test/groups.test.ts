import { describe, expect, it } from 'vitest';
import type { Notification } from '@/features/notifications/api';
import { groupOf, withGroups } from '@/features/notifications/groups';

const now = new Date(2026, 11, 27, 0, 30);

describe('[034-AC4] the group of a notification', () => {
  it.each([
    ['a minute ago', new Date(2026, 11, 27, 0, 29), 'today'],
    ['at midnight', new Date(2026, 11, 27, 0, 0), 'today'],
    ['an hour ago, but before midnight', new Date(2026, 11, 26, 23, 30), 'yesterday'],
    ['the beginning of yesterday', new Date(2026, 11, 26, 0, 0), 'yesterday'],
    ['two days ago', new Date(2026, 11, 25, 23, 59), 'week'],
    ['the seventh day', new Date(2026, 11, 21, 0, 0), 'week'],
    ['the eighth day', new Date(2026, 11, 20, 23, 59), 'month'],
    ['the thirtieth day', new Date(2026, 10, 28, 0, 0), 'month'],
    ['a day more', new Date(2026, 10, 27, 23, 59), 'earlier'],
    // the clock of the server may be ahead
    ['in a second', new Date(2026, 11, 27, 0, 30, 1), 'today'],
  ])('%s', (_, createdAt, group) => {
    expect(groupOf(createdAt, now)).toBe(group);
  });

  it('only the first row of a group has its name', () => {
    const list = [27, 27, 26, 1].map((day) => ({ createdAt: new Date(2026, 11, day, 0, 10).toISOString() }) as Notification);
    expect(withGroups(list, now).map(({ starts }) => starts)).toEqual(['today', undefined, 'yesterday', 'month']);
  });
});
