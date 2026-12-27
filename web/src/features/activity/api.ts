import type { GridPost } from '@/features/profile/api';
import { baseApi } from '@/shared/api/base-api';

type LikedPart = { posts: (GridPost & { author: string })[]; next: string | null };
export type ActivityComment = { id: string; text: string; createdAt: string; post: GridPost & { author: string } };
type CommentedPart = { comments: ActivityComment[]; next: string | null };

const partOf = (address: string, after: string | null) => (after ? `${address}?after=${encodeURIComponent(after)}` : address);

const activityApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getLiked: build.infiniteQuery<LikedPart, void, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ pageParam }) => partOf('activity/likes', pageParam),
    }),
    getCommented: build.infiniteQuery<CommentedPart, void, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ pageParam }) => partOf('activity/comments', pageParam),
    }),
  }),
});

export const { useGetLikedInfiniteQuery, useGetCommentedInfiniteQuery } = activityApi;
