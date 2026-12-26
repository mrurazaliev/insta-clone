import type { GridPost } from '@/features/profile/api';
import { baseApi } from '@/shared/api/base-api';

type FoundPart = { posts: (GridPost & { author: string })[]; next: string | null };

const searchPostsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    searchPosts: build.infiniteQuery<FoundPart, string, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ queryArg: text, pageParam }) =>
        `search/posts?text=${encodeURIComponent(text)}${pageParam ? `&after=${encodeURIComponent(pageParam)}` : ''}`,
    }),
  }),
});

export const { useSearchPostsInfiniteQuery } = searchPostsApi;
