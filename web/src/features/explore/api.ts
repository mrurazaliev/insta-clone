import type { GridPost } from '@/features/profile/api';
import { baseApi } from '@/shared/api/base-api';

type ExplorePart = { posts: (GridPost & { author: string })[]; next: string | null };

export const exploreApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getExplore: build.infiniteQuery<ExplorePart, void, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ pageParam }) => `explore${pageParam ? `?after=${encodeURIComponent(pageParam)}` : ''}`,
    }),
  }),
});

export const { useGetExploreInfiniteQuery } = exploreApi;
