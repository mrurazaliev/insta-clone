import { baseApi } from '@/shared/api/base-api';

const problemsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    sendProblem: build.mutation<null, { requestId: string; text: string }>({
      query: (body) => ({ url: 'problems', method: 'POST', body }),
    }),
  }),
});

export const { useSendProblemMutation } = problemsApi;
