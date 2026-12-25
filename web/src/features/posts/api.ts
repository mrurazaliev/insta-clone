import { baseApi } from '@/shared/api/base-api';
import type { AppDispatch } from '@/shared/store/store';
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

type NewPost = Pick<Post, 'shape' | 'caption' | 'photos'> & { requestId: string };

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
    sendPhoto: build.mutation<{ id: string }, { photo: Blob; shape: Shape }>({
      query: ({ photo, shape }) => ({ url: `photos?shape=${shape}`, method: 'POST', body: photo, timeout: 60_000 }),
    }),
    // `photos` are the ids of sent photos; the same `requestId` never makes a second post (ADR-0013)
    createPost: build.mutation<Post, NewPost>({ query: (body) => ({ url: 'posts', method: 'POST', body }) }),
  }),
});

export const { useGetFeedInfiniteQuery, useGetPostQuery, useSendPhotoMutation, useCreatePostMutation } = postsApi;

// These change the lists of posts on this tab without asking the server. A feature with a list of posts adds it here.

export const showNewPost = (post: Post) => (dispatch: AppDispatch) => {
  dispatch(
    postsApi.util.updateQueryData('getFeed', undefined, ({ pages }) => {
      // a repeated sending gives a post that can already be there
      for (const part of pages) part.posts = part.posts.filter(({ id }) => id !== post.id);
      pages[0]?.posts.unshift(post);
    }),
  );
};
