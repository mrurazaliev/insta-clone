import { showReactions, type Post } from '@/features/posts/api';
import type { GridPost } from '@/features/profile/api';
import { changeLike } from '@/features/reactions/api';
import { baseApi } from '@/shared/api/base-api';
import type { AppDispatch } from '@/shared/store/store';

type Reposts = Pick<Post, 'reposts' | 'reposted'>;
type RepostsPart = { posts: (GridPost & { author: string })[]; next: string | null };

const repostsApi = baseApi.enhanceEndpoints({ addTagTypes: ['Reposts'] }).injectEndpoints({
  endpoints: (build) => ({
    saveRepost: build.mutation<Reposts, { id: string; reposted: boolean }>({
      query: ({ id, reposted }) => ({ url: `posts/${encodeURIComponent(id)}/repost`, method: reposted ? 'PUT' : 'DELETE' }),
      // a tab can lie under the open publication
      invalidatesTags: (saved) => (saved ? ['Reposts'] : []),
    }),
    getReposts: build.infiniteQuery<RepostsPart, string, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ queryArg, pageParam }) =>
        `profiles/${encodeURIComponent(queryArg)}/reposts${pageParam ? `?after=${encodeURIComponent(pageParam)}` : ''}`,
      providesTags: ['Reposts'],
    }),
  }),
});

export const { useGetRepostsInfiniteQuery } = repostsApi;

// A publication was deleted: the tab that is open asks for its reposts again.
export const renewReposts = () => repostsApi.util.invalidateTags(['Reposts']);

// The same as a like: it changes at once, the last wish wins, and an error comes back when it was not saved.
export const toggleRepost = (post: Post) => (dispatch: AppDispatch) =>
  changeLike(
    `repost of ${post.id}`,
    { liked: post.reposted, likes: post.reposts },
    ({ liked, likes }) => dispatch(showReactions(post.id, { reposted: liked, reposts: likes })),
    async (reposted) => {
      const { data, error } = await dispatch(repostsApi.endpoints.saveRepost.initiate({ id: post.id, reposted }));
      return { data: data && { liked: data.reposted, likes: data.reposts }, error };
    },
  );
