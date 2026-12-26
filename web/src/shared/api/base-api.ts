import {
  createApi,
  fetchBaseQuery,
  type BaseQueryApi,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { openPage } from '@/shared/lib/open-page';
import { answered, isAwake, notAnswered, waitEnded, waitStarted, type ServerState } from '@/shared/store/server-slice';
import { errorData } from './api-error';
import { patience, untilAnswered } from './until-answered';

const send = fetchBaseQuery({ baseUrl: '/api', timeout: 10_000 });

type Extra = Parameters<typeof send>[2];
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

// `work` has to end at once when the internet is lost or the request is cancelled: `stop` says so.
async function whileOnline<T>(api: BaseQueryApi, work: (stop: AbortController) => Promise<T>) {
  const stop = new AbortController();
  const end = () => stop.abort();

  api.signal.addEventListener('abort', end);
  window.addEventListener('offline', end);
  try {
    return await work(stop);
  } finally {
    window.removeEventListener('offline', end);
    api.signal.removeEventListener('abort', end);
  }
}

// Repeats a request that changes nothing while the server is waking up (ADR-0011).
async function sendUntilAnswered(args: string | FetchArgs, api: BaseQueryApi, extra: Extra, deadline: () => number) {
  const request = typeof args === 'string' ? { url: args } : args;

  api.dispatch(waitStarted(Date.now()));
  try {
    return await whileOnline(api, (stop) =>
      untilAnswered({
        ask: async (timeout) => {
          const result = await sendOnce({ ...request, timeout }, { ...api, signal: stop.signal }, extra);
          if (!navigator.onLine) stop.abort();
          return result;
        },
        isAnswer,
        deadline,
        signal: stop.signal,
      }),
    );
  } finally {
    api.dispatch(waitEnded());
  }
}

function read(args: string | FetchArgs, api: BaseQueryApi, extra: Extra) {
  const start = Date.now();
  // sections share a request, and each has its own 90 seconds
  return sendUntilAnswered(args, api, extra, () => Math.max(start, serverState(api).openedAt) + patience);
}

// our own code, the server never sends it
const connectionLost = { status: 'CUSTOM_ERROR', error: 'Offline', data: { code: 'connection_lost' } } as const;

// Comes back without an error when the server is ready for a change, or says why it is not.
export async function wakeServer(api: BaseQueryApi, extra: Extra): Promise<FetchBaseQueryError | undefined> {
  if (!navigator.onLine) return connectionLost;
  if (isAwake(serverState(api))) return;

  const deadline = Date.now() + patience;
  const result = await sendUntilAnswered('health', api, extra, () => deadline);
  // the person has left the form or made another choice
  if (api.signal.aborted) return { status: 'CUSTOM_ERROR', error: 'Cancelled' };
  if (isAnswer(result)) return;
  if (!navigator.onLine) return connectionLost;
  return result.error;
}

// A change is sent once and never repeated: only the wait before it is.
async function change(args: string | FetchArgs, api: BaseQueryApi, extra: Extra) {
  const error = await wakeServer(api, extra);
  if (error) return { error };

  const result = await whileOnline(api, (stop) => sendOnce(args, { ...api, signal: stop.signal }, extra));
  return !isAnswer(result) && !navigator.onLine ? { error: connectionLost } : result;
}

// here a session that ended, or never was, is an ordinary thing (002-AC66, 003-AC13)
const forGuests = ['logout', 'getVisitor'];

// The person is logging out: a request that reaches the server later must not lead to the login page
// with a way back. A new page starts anew, so this is only taken back when logout fails.
let isLoggingOut = false;

// A quiet question is not asked by the person: it is sent once, waits for nobody and never leads to the login page (ADR-0016).
type Options = { quiet?: boolean };

// An ended session is handled here, once, for every request of the site (ADR-0006).
const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError, Options> = async (args, api, extra) => {
  if (extra?.quiet) return sendOnce(args, api, extra);

  if (api.endpoint === 'logout') isLoggingOut = true;
  const result = await (api.type === 'query' ? read : change)(args, api, extra);
  const isSessionOver = errorData(result.error).code === 'login_required';
  if (api.endpoint === 'logout' && result.error && !isSessionOver) isLoggingOut = false;
  if (!isSessionOver || forGuests.includes(api.endpoint)) return result;

  if (!isLoggingOut) openPage(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  // no answer: the page is being left, so nothing on it should change
  return new Promise<never>(() => {});
};

// The only way the site asks the backend. A feature adds its requests with injectEndpoints.
export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery,
  refetchOnMountOrArgChange: true,
  refetchOnReconnect: true,
  // a Story that was seen or deleted changes the ring in the profile (026-AC7)
  tagTypes: ['Profile'],
  endpoints: () => ({}),
});
