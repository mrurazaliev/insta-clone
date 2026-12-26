import type { Post } from '@/features/posts/api';
import { baseApi } from '@/shared/api/base-api';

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
