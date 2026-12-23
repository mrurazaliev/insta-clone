import { baseApi } from './base-api';

// Until sections have data of their own, each asks whether the server and database work.
export const healthApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getHealth: build.query<{ ok: boolean }, void>({ query: () => 'health' }),
  }),
});

export const { useGetHealthQuery } = healthApi;
