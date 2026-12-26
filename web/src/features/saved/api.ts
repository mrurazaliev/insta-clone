import { showReactions, type Post } from '@/features/posts/api';
import type { GridPost } from '@/features/profile/api';
import { changeLike } from '@/features/reactions/api';
import { baseApi } from '@/shared/api/base-api';
import type { AppDispatch } from '@/shared/store/store';

type SavedPart = { posts: (GridPost & { author: string })[]; next: string | null };

const savedApi = baseApi.enhanceEndpoints({ addTagTypes: ['Saved'] }).injectEndpoints({
  endpoints: (build) => ({
    savePost: build.mutation<Pick<Post, 'saved'>, { id: string; saved: boolean }>({
      query: ({ id, saved }) => ({ url: `posts/${encodeURIComponent(id)}/save`, method: saved ? 'PUT' : 'DELETE' }),
      // the tab can lie under the open publication
      invalidatesTags: (answer) => (answer ? ['Saved'] : []),
    }),
    getSaved: build.infiniteQuery<SavedPart, void, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ pageParam }) => `saved${pageParam ? `?after=${encodeURIComponent(pageParam)}` : ''}`,
      providesTags: ['Saved'],
    }),
  }),
});

export const { useGetSavedInfiniteQuery } = savedApi;

// A publication was deleted: the tab that is open asks for its list again.
export const renewSaved = () => savedApi.util.invalidateTags(['Saved']);

// The same as a like, only without a number.
export const toggleSave = (post: Post) => (dispatch: AppDispatch) =>
  changeLike(
    `save of ${post.id}`,
    { liked: post.saved, likes: 0 },
    ({ liked }) => dispatch(showReactions(post.id, { saved: liked })),
    async (saved) => {
      const { data, error } = await dispatch(savedApi.endpoints.savePost.initiate({ id: post.id, saved }));
      return { data: data && { liked: data.saved, likes: 0 }, error };
    },
  );
