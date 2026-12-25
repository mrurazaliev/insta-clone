import { baseApi } from '@/shared/api/base-api';
import type { Shape } from './rules';

export type Post = {
  id: string;
  // username
  author: string;
  own: boolean;
  shape: Shape;
  caption: string;
  createdAt: string;
  // links that work for 15 minutes, in order
  photos: string[];
};

type FeedPart = { posts: Post[]; next: string | null };

const postAddress = (id: string) => `posts/${encodeURIComponent(id)}`;

export const postsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // the place where the next part starts comes with each part, `null` at the end
    getFeed: build.infiniteQuery<FeedPart, void, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ pageParam }) => (pageParam ? `feed?after=${encodeURIComponent(pageParam)}` : 'feed'),
    }),
    getPost: build.query<Post, string>({ query: postAddress }),
    // the same request for a photo whose link has expired: its failure must not touch the post on the screen
    getNewLinks: build.query<string[], string>({ query: postAddress, transformResponse: (post: Post) => post.photos }),
  }),
});

export const { useGetFeedInfiniteQuery, useGetPostQuery } = postsApi;
