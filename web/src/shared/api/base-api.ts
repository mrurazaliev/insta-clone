import { createApi, fetchBaseQuery, type BaseQueryFn, type FetchArgs, type FetchBaseQueryError } from '@reduxjs/toolkit/query/react';
import { openPage } from '@/shared/lib/open-page';
import { errorData } from './api-error';

const send = fetchBaseQuery({ baseUrl: '/api', timeout: 10_000 });

// An ended session is handled here, once, for every request of the site (ADR-0006).
const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (args, api, extra) => {
  const result = await send(args, api, extra);
  // logging out with an ended session is an ordinary logout (002-AC66)
  if (errorData(result.error).code !== 'login_required' || api.endpoint === 'logout') return result;

  openPage(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  // no answer: the page is being left, so nothing on it should change
  return new Promise<never>(() => {});
};

// The only way the site asks the backend. A feature adds its requests with injectEndpoints.
export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery,
  refetchOnMountOrArgChange: true,
  refetchOnReconnect: true,
  endpoints: () => ({}),
});
