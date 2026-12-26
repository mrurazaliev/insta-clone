import type { Profile } from '@/features/profile/api';
import { baseApi } from '@/shared/api/base-api';

// close friends or those who follow each other with me
export type Group = 'close' | 'mutual';

type Follower = Pick<Profile, 'username' | 'name' | 'avatar'> & { close: boolean };
type FollowersPart = { people: Follower[]; next: string | null };

// `instants` are ids from old to new
export type Waiting = { username: string; avatar: string | null; instants: string[] };
// the link works for 15 minutes
type Opened = { link: string; createdAt: string };

export const instantsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // my followers, and which of them are close friends
    getCloseFriends: build.infiniteQuery<FollowersPart, void, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ pageParam }) => (pageParam ? `close-friends?after=${encodeURIComponent(pageParam)}` : 'close-friends'),
    }),
    // it changes at once and goes back when it was not saved
    saveCloseFriend: build.mutation<null, { username: string; close: boolean }>({
      query: ({ username, close }) => ({ url: `close-friends/${encodeURIComponent(username)}`, method: close ? 'PUT' : 'DELETE' }),
      onQueryStarted: ({ username, close }, { dispatch, queryFulfilled }) => {
        const change = dispatch(
          instantsApi.util.updateQueryData('getCloseFriends', undefined, ({ pages }) => {
            const person = pages.flatMap((part) => part.people).find((one) => one.username === username);
            if (person) person.close = close;
          }),
        );
        queryFulfilled.catch(change.undo);
      },
    }),
    sendInstantPhoto: build.mutation<{ id: string }, Blob>({
      query: (body) => ({ url: 'instant-photos', method: 'POST', body, timeout: 60_000 }),
    }),
    // `photo` is the id of a sent file; the same `requestId` never sends a second time (ADR-0013)
    sendInstant: build.mutation<unknown, { requestId: string; photo: string; to: Group }>({
      query: (body) => ({ url: 'instants', method: 'POST', body }),
    }),
    getWaiting: build.query<Waiting[], void>({
      query: () => 'instants',
      transformResponse: ({ authors }: { authors: Waiting[] }) => authors,
    }),
    // It can be opened once: only the same `requestId` gets the link again, for a minute.
    openInstant: build.mutation<Opened, { id: string; requestId: string }>({
      query: ({ id, requestId }) => ({ url: `instants/${id}/open`, method: 'POST', body: { requestId } }),
    }),
  }),
});

export const {
  useGetCloseFriendsInfiniteQuery,
  useSaveCloseFriendMutation,
  useSendInstantPhotoMutation,
  useSendInstantMutation,
  useGetWaitingQuery,
  useOpenInstantMutation,
} = instantsApi;

// It was opened, or somebody opened it elsewhere: it does not wait here any more.
export const forgetInstant = (id: string) =>
  instantsApi.util.updateQueryData('getWaiting', undefined, (authors) =>
    authors
      .map((author) => ({ ...author, instants: author.instants.filter((one) => one !== id) }))
      .filter((author) => author.instants.length > 0),
  );
