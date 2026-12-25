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

const postAddress = (id: string) => `posts/${encodeURIComponent(id)}`;

export const postsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getPost: build.query<Post, string>({ query: postAddress }),
    // the same request for a photo whose link has expired: its failure must not touch the post on the screen
    getNewLinks: build.query<string[], string>({ query: postAddress, transformResponse: (post: Post) => post.photos }),
  }),
});

export const { useGetPostQuery } = postsApi;
