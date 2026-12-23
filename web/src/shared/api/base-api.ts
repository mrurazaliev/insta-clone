import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

// The only way the site asks the backend. A feature adds its requests with injectEndpoints.
export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({ baseUrl: '/api', timeout: 10_000 }),
  refetchOnMountOrArgChange: true,
  refetchOnReconnect: true,
  endpoints: () => ({}),
});
