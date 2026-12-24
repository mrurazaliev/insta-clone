import {
  createApi,
  fetchBaseQuery,
  type BaseQueryApi,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { openPage } from '@/shared/lib/open-page';
import { answered, notAnswered, waitEnded, waitStarted, type ServerState } from '@/shared/store/server-slice';
import { errorData } from './api-error';
import { patience, untilAnswered } from './until-answered';

const send = fetchBaseQuery({ baseUrl: '/api', timeout: 10_000 });

type Extra = Parameters<BaseQueryFn>[2];
type Result = Awaited<ReturnType<typeof send>>;

const serverState = (api: BaseQueryApi) => (api.getState() as { server: ServerState }).server;

// Silence, a refusal and a page of the hosting are not answers of our server: its errors have a code.
const isAnswer = ({ error }: Result) => !error || errorData(error).code !== undefined;

async function sendOnce(args: string | FetchArgs, api: BaseQueryApi, extra: Extra) {
  const sentAt = Date.now();
  const result = await send(args, api, extra);
  api.dispatch(isAnswer(result) ? answered(Date.now()) : notAnswered(sentAt));
  return result;
}

// Repeats a request that changes nothing while the server is waking up (ADR-0011).
// The wait ends at once when the internet is lost or the request is cancelled.
async function sendUntilAnswered(args: string | FetchArgs, api: BaseQueryApi, extra: Extra, deadline: () => number) {
  const stop = new AbortController();
  const end = () => stop.abort();
  const request = typeof args === 'string' ? { url: args } : args;

  api.signal.addEventListener('abort', end);
  window.addEventListener('offline', end);
  api.dispatch(waitStarted(Date.now()));
  try {
    return await untilAnswered({
      ask: async (timeout) => {
        const result = await sendOnce({ ...request, timeout }, { ...api, signal: stop.signal }, extra);
        if (!navigator.onLine) end();
        return result;
      },
      isAnswer,
      deadline,
      signal: stop.signal,
    });
  } finally {
    api.dispatch(waitEnded());
    window.removeEventListener('offline', end);
    api.signal.removeEventListener('abort', end);
  }
}

function read(args: string | FetchArgs, api: BaseQueryApi, extra: Extra) {
  const start = Date.now();
  // sections share a request, and each has its own 90 seconds
  return sendUntilAnswered(args, api, extra, () => Math.max(start, serverState(api).openedAt) + patience);
}

// An ended session is handled here, once, for every request of the site (ADR-0006).
const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (args, api, extra) => {
  const result = await (api.type === 'query' ? read : sendOnce)(args, api, extra);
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
