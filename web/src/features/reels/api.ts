import type { Post } from '@/features/posts/api';
import { baseApi } from '@/shared/api/base-api';

// one part of the Reels, from new to old
export type ReelsPart = { posts: Post[]; next: string | null };

// `video` and `cover` are the ids of sent files
type NewReel = { requestId: string; video: string; cover: string; caption: string; isAi: boolean };

export const reelsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // the place where the next part starts comes with each part, `null` at the end
    getReels: build.infiniteQuery<ReelsPart, void, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ pageParam }) => (pageParam ? `reels?after=${encodeURIComponent(pageParam)}` : 'reels'),
      // every opening of the section starts from the newest one
      keepUnusedDataFor: 0,
    }),
    // for a video whose link has expired: its failure must not touch the Reel on the screen
    getNewVideoLink: build.query<string | undefined, string>({
      query: (id) => `posts/${encodeURIComponent(id)}`,
      transformResponse: (post: Post) => post.video?.link,
    }),
    sendReelFile: build.mutation<{ id: string }, { file: Blob; kind: 'video' | 'cover' }>({
      query: ({ file, kind }) => ({ url: `reel-files?kind=${kind}`, method: 'POST', body: file, timeout: kind === 'video' ? 120_000 : 60_000 }),
    }),
    // the same `requestId` never makes a second Reel (ADR-0013)
    createReel: build.mutation<Post, NewReel>({ query: (body) => ({ url: 'reels', method: 'POST', body }) }),
  }),
});

export const { useGetReelsInfiniteQuery, useSendReelFileMutation, useCreateReelMutation } = reelsApi;
