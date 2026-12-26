import { chatsApi, useLastNews } from '@/features/chats/api';
import type { FollowState } from '@/features/profile/api';
import { baseApi } from '@/shared/api/base-api';

export type Filter = 'all' | 'following' | 'comments' | 'follows' | 'mentions';

export type NotificationKind =
  | 'postLike'
  | 'postComment'
  | 'answer'
  | 'commentLike'
  | 'repost'
  | 'storyLike'
  | 'storyComment'
  | 'follow'
  | 'missedCall'
  | 'messageRequest'
  | 'mention'
  | 'missedVideoCall';

export type Notification = {
  key: string;
  kind: NotificationKind;
  // who did it
  username: string;
  avatar: string | null;
  createdAt: string;
  // the first 100 characters of a comment
  text: string | null;
  // empty for a follow, a call and a Story, and when the publication is unavailable
  postId: string | null;
  photo: string | null;
  available: boolean;
  // how I follow a new follower
  follow?: FollowState;
};

// `seenTo` is the date of the newest one that was seen before this answer
type NotificationsPart = { notifications: Notification[]; next: string | null; seenTo: string | null };

export const notificationsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getNotifications: build.infiniteQuery<NotificationsPart, Filter, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ queryArg, pageParam }) => {
        const asked = [queryArg !== 'all' && `filter=${queryArg}`, pageParam && `after=${encodeURIComponent(pageParam)}`].filter(Boolean);
        return asked.length ? `notifications?${asked.join('&')}` : 'notifications';
      },
    }),
    markSeen: build.mutation<null, string>({
      query: (to) => ({ url: 'notifications/seen', method: 'PUT', body: { to } }),
      extraOptions: { quiet: true },
      // the number goes at once; if something newer has come, the next answer with the news brings it back
      onQueryStarted: (_, { dispatch, queryFulfilled }) => {
        const hide = () =>
          dispatch(
            chatsApi.util.updateQueryData('getNews', undefined, (news) => {
              news.notifications = 0;
            }),
          );
        queryFulfilled.then(hide, () => {});
      },
    }),
  }),
});

export const { useGetNotificationsInfiniteQuery, useMarkSeenMutation } = notificationsApi;

// how many are new, from the last answer with the news (ADR-0016)
export const useNewNotifications = () => useLastNews().data?.notifications ?? 0;
