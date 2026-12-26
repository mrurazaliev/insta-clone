import { postsApi, type Post } from '@/features/posts/api';
import { profileApi } from '@/features/profile/api';
import { reelsApi } from '@/features/reels/api';
import { accountApi } from '@/shared/api/account-api';
import { baseApi } from '@/shared/api/base-api';
import type { AppDispatch, RootState } from '@/shared/store/store';
import { placeByDate } from './place-by-date';

export type ArchiveStory = { id: string; kind: 'photo' | 'video'; createdAt: string; picture: string; color: string | null };
export type ArchivePost = { id: string; createdAt: string; picture: string; photos: number };
export type ArchiveReel = { id: string; createdAt: string; picture: string };
export type ArchiveStoryView = ArchiveStory & {
  mentions: { username: string; x: number; y: number }[];
  comments: number;
  views: number;
  links: { file: string; cover: string | null };
};

type StoriesPart = { stories: ArchiveStory[]; next: string | null };
type PostsPart = { posts: ArchivePost[]; next: string | null };
type ReelsPart = { reels: ArchiveReel[]; next: string | null };

const partOf = (address: string, after: string | null) => (after ? `${address}?after=${encodeURIComponent(after)}` : address);

export const archiveApi = baseApi.enhanceEndpoints({ addTagTypes: ['Archive'] }).injectEndpoints({
  endpoints: (build) => ({
    getArchiveStories: build.infiniteQuery<StoriesPart, void, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ pageParam }) => partOf('archive/stories', pageParam),
      providesTags: ['Archive'],
    }),
    getArchivePosts: build.infiniteQuery<PostsPart, void, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ pageParam }) => partOf('archive/posts', pageParam),
      providesTags: ['Archive'],
    }),
    getArchiveReels: build.infiniteQuery<ReelsPart, void, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ pageParam }) => partOf('archive/reels', pageParam),
      providesTags: ['Archive'],
    }),
    getArchiveStory: build.query<ArchiveStoryView, string>({
      query: (id) => `archive/stories/${encodeURIComponent(id)}`,
      keepUnusedDataFor: 0,
    }),
    getArchivePost: build.query<Post, { id: string; kind: 'posts' | 'reels' }>({
      query: ({ id, kind }) => `archive/${kind}/${encodeURIComponent(id)}`,
      keepUnusedDataFor: 0,
    }),
    restoreArchivePost: build.mutation<null, { id: string; kind: 'posts' | 'reels' }>({
      query: ({ id, kind }) => ({ url: `archive/${kind}/${encodeURIComponent(id)}/restore`, method: 'POST' }),
      invalidatesTags: ['Archive'],
      async onQueryStarted({ id, kind }, { dispatch, queryFulfilled, getState }) {
        try {
          await queryFulfilled;
        } catch {
          return;
        }
        try {
          const post = await dispatch(postsApi.endpoints.getPost.initiate(id, { forceRefetch: true })).unwrap();
          showRestored(dispatch, getState as () => RootState, post, kind);
        } catch {
          // the publication is already restored; the lists catch up on the next visit
        }
      },
    }),
    eraseArchivePost: build.mutation<null, { id: string; kind: 'posts' | 'reels' }>({
      query: ({ id, kind }) => ({ url: `archive/${kind}/${encodeURIComponent(id)}`, method: 'DELETE' }),
      invalidatesTags: ['Archive'],
    }),
    eraseArchiveStory: build.mutation<null, string>({
      query: (id) => ({ url: `archive/stories/${encodeURIComponent(id)}`, method: 'DELETE' }),
      invalidatesTags: ['Archive'],
    }),
  }),
});

// The restored publication keeps its date, so it takes that place in the lists that are already loaded.
function showRestored(dispatch: AppDispatch, getState: () => RootState, post: Post, kind: 'posts' | 'reels') {
  const putInFeed = () => dispatch(postsApi.util.updateQueryData('getFeed', undefined, ({ pages }) => placeByDate(pages, post)));
  putInFeed();
  void dispatch(postsApi.util.getRunningQueryThunk('getFeed', undefined))?.then(putInFeed);
  if (kind === 'reels') {
    const putInReels = () => dispatch(reelsApi.util.updateQueryData('getReels', undefined, ({ pages }) => placeByDate(pages, post)));
    putInReels();
    void dispatch(reelsApi.util.getRunningQueryThunk('getReels', undefined))?.then(putInReels);
  }
  const username = accountApi.endpoints.getAccount.select()(getState()).data?.username;
  if (!username) return;
  // the grid has no dates, so a loaded grid is asked again and the server puts the post by its date
  if (profileApi.endpoints.getGrid.select(username)(getState()).data) {
    void dispatch(profileApi.endpoints.getGrid.initiate(username, { subscribe: false, forceRefetch: true }));
  }
  for (const name of [undefined, username]) {
    dispatch(
      profileApi.util.updateQueryData('getProfile', name, (profile) => {
        profile.posts += 1;
      }),
    );
  }
}

export const {
  useGetArchiveStoriesInfiniteQuery,
  useGetArchivePostsInfiniteQuery,
  useGetArchiveReelsInfiniteQuery,
  useGetArchiveStoryQuery,
  useGetArchivePostQuery,
  useRestoreArchivePostMutation,
  useEraseArchivePostMutation,
  useEraseArchiveStoryMutation,
} = archiveApi;
