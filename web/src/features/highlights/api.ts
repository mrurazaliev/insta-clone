import type { Links } from '@/features/stories/api';
import { baseApi } from '@/shared/api/base-api';

export type HighlightStory = {
  id: string;
  color: string | null;
  createdAt: string;
  kind: 'photo' | 'video' | 'post';
  picture: string | null;
  comments: number;
  views: number;
};
export type HighlightCover = { story: string; picture: string | null } | null;
export type HighlightFolder = { id: string; name: string; createdAt: string; cover: HighlightCover; stories: HighlightStory[]; next: string | null };
export type Highlight = HighlightFolder & { author: string; own: boolean };
export type HighlightRowItem = { id: string; name: string; cover: HighlightCover };
export type HighlightStoryView = { story: HighlightStory; links: Links };

type HighlightsPart = { highlights: HighlightRowItem[]; next: string | null };

const partOf = (address: string, after: string | null) => (after ? `${address}?after=${encodeURIComponent(after)}` : address);

export const highlightsApi = baseApi.enhanceEndpoints({ addTagTypes: ['Highlights'] }).injectEndpoints({
  endpoints: (build) => ({
    getHighlights: build.infiniteQuery<HighlightsPart, string, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ queryArg, pageParam }) => partOf(`highlights?author=${encodeURIComponent(queryArg)}`, pageParam),
      providesTags: ['Highlights'],
    }),
    getHighlight: build.infiniteQuery<Highlight, string, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ queryArg, pageParam }) => partOf(`highlights/${encodeURIComponent(queryArg)}`, pageParam),
      providesTags: ['Highlights'],
    }),
    getHighlightStory: build.query<HighlightStoryView, { id: string; storyId: string }>({
      query: ({ id, storyId }) => `highlights/${encodeURIComponent(id)}/stories/${encodeURIComponent(storyId)}`,
      keepUnusedDataFor: 0,
    }),
    createHighlight: build.mutation<HighlightFolder, { name: string; stories: string[] }>({
      query: (body) => ({ url: 'highlights', method: 'POST', body }),
      invalidatesTags: ['Highlights'],
    }),
    renameHighlight: build.mutation<HighlightFolder, { id: string; name: string }>({
      query: ({ id, name }) => ({ url: `highlights/${encodeURIComponent(id)}`, method: 'PATCH', body: { name } }),
      invalidatesTags: ['Highlights'],
    }),
    addHighlightStory: build.mutation<HighlightFolder, { id: string; story: string }>({
      query: ({ id, story }) => ({ url: `highlights/${encodeURIComponent(id)}/stories`, method: 'POST', body: { story } }),
      invalidatesTags: ['Highlights'],
    }),
    removeHighlightStory: build.mutation<null, { id: string; storyId: string }>({
      query: ({ id, storyId }) => ({ url: `highlights/${encodeURIComponent(id)}/stories/${encodeURIComponent(storyId)}`, method: 'DELETE' }),
      invalidatesTags: ['Highlights'],
    }),
    deleteHighlight: build.mutation<null, string>({
      query: (id) => ({ url: `highlights/${encodeURIComponent(id)}`, method: 'DELETE' }),
      invalidatesTags: ['Highlights'],
    }),
  }),
});

export const {
  useGetHighlightsInfiniteQuery,
  useGetHighlightInfiniteQuery,
  useGetHighlightStoryQuery,
  useCreateHighlightMutation,
  useRenameHighlightMutation,
  useAddHighlightStoryMutation,
  useRemoveHighlightStoryMutation,
  useDeleteHighlightMutation,
} = highlightsApi;
