import { baseApi } from '@/shared/api/base-api';

export const reasons = ['spam', 'bullying', 'violence', 'nudity', 'other'] as const;
export type Reason = (typeof reasons)[number];

const reportsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    reportPost: build.mutation<null, { postId: string; reason: Reason }>({
      query: ({ postId, reason }) => ({ url: `posts/${encodeURIComponent(postId)}/report`, method: 'PUT', body: { reason } }),
    }),
  }),
});

export const { useReportPostMutation } = reportsApi;
