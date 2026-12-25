import { baseApi } from '@/shared/api/base-api';
import type { ProfileValues } from './schema';

export type Profile = {
  username: string;
  name: string;
  bio: string;
  posts: number;
  followers: number;
  following: number;
  // whether I follow this person
  followed: boolean;
  mine: boolean;
};

// the link to the small first photo works for 15 minutes, `photos` is how many there are
export type GridPost = { id: string; photo: string; photos: number };
type GridPart = { posts: GridPost[]; next: string | null };


export type Side = 'followers' | 'following';
type PeoplePart = { people: { username: string; name: string }[]; next: string | null };
const address = (username: string) => `profiles/${encodeURIComponent(username)}`;

// my own profile is asked for without a username on /profile
const shownAs = (profile: Profile) => (profile.mine ? [undefined, profile.username] : [profile.username]);

// The answer to a change is the new profile: it is shown at once. The error is shown where the change was made.
export const profileApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getProfile: build.query<Profile, string | undefined>({
      query: (username) => (username ? address(username) : 'profiles'),
    }),
    getGrid: build.infiniteQuery<GridPart, string, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ queryArg, pageParam }) =>
        `${address(queryArg)}/posts${pageParam ? `?after=${encodeURIComponent(pageParam)}` : ''}`,
    }),
        getPeople: build.infiniteQuery<PeoplePart, { username: string; side: Side }, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ queryArg: { username, side }, pageParam }) =>
        `${address(username)}/${side}${pageParam ? `?after=${encodeURIComponent(pageParam)}` : ''}`,
    }),
    updateProfile: build.mutation<Profile, ProfileValues>({
      query: (body) => ({ url: 'profiles', method: 'PATCH', body }),
      onQueryStarted: (_, { dispatch, queryFulfilled }) => {
        queryFulfilled.then(
          ({ data }) =>
            shownAs(data).forEach((username) => dispatch(profileApi.util.updateQueryData('getProfile', username, () => data))),
          () => {},
        );
      },
    }),
    follow: build.mutation<Profile, { username: string; follow: boolean }>({
      query: ({ username, follow }) => ({ url: `${address(username)}/follow`, method: follow ? 'PUT' : 'DELETE' }),
      onQueryStarted: ({ username }, { dispatch, queryFulfilled }) => {
        queryFulfilled.then(
          ({ data }) => dispatch(profileApi.util.updateQueryData('getProfile', username, () => data)),
          () => {},
        );
      },
    }),
  }),
});

export const {
  useGetProfileQuery,
  useGetGridInfiniteQuery,
  useGetPeopleInfiniteQuery,
  useUpdateProfileMutation,
  useFollowMutation,
} = profileApi;