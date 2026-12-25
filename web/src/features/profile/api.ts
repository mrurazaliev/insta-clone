import { baseApi } from '@/shared/api/base-api';
import type { AppDispatch } from '@/shared/store/store';
import type { ProfileValues } from './schema';

export type Profile = {
  username: string;
  name: string;
  bio: string;
  // a link that works for 15 minutes
  avatar: string | null;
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


// `followed` is not in the answer: it is set here when the person is followed from the list
export type RecommendedPerson = Pick<Profile, 'username' | 'name' | 'avatar'> & { followed?: boolean };

export type Side = 'followers' | 'following';
type PeoplePart = { people: { username: string; name: string; avatar: string | null }[]; next: string | null };
const address = (username: string) => `profiles/${encodeURIComponent(username)}`;

// my own profile is asked for without a username on /profile
const shownAs = (profile: Profile) => (profile.mine ? [undefined, profile.username] : [profile.username]);

// The answer to a change is the new profile: it is shown at once. The error is shown where the change was made.
export const profileApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getProfile: build.query<Profile, string | undefined>({
      query: (username) => (username ? address(username) : 'profiles'),
    }),
    // the same request for an avatar whose link has expired: its failure must not touch the profile on the screen
    getNewAvatar: build.query<string | null, string>({ query: address, transformResponse: (profile: Profile) => profile.avatar }),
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
    // popular people I do not follow; every opening of Home asks anew
    getRecommendations: build.query<RecommendedPerson[], void>({
      query: () => 'recommendations',
      transformResponse: ({ people }: { people: RecommendedPerson[] }) => people,
      keepUnusedDataFor: 0,
    }),
    updateProfile: build.mutation<Profile, ProfileValues>({
      query: (body) => ({ url: 'profiles', method: 'PATCH', body }),
      onQueryStarted: (_, { dispatch, queryFulfilled }) => {
        queryFulfilled.then(({ data }) => dispatch(showProfile(data)), () => {});
      },
    }),
    changeAvatar: build.mutation<Profile, Blob>({
      query: (photo) => ({ url: 'avatar', method: 'PUT', body: photo, timeout: 60_000 }),
      onQueryStarted: (_, { dispatch, queryFulfilled }) => {
        queryFulfilled.then(({ data }) => dispatch(showProfile(data)), () => {});
      },
    }),
    follow: build.mutation<Profile, { username: string; follow: boolean }>({
      query: ({ username, follow }) => ({ url: `${address(username)}/follow`, method: follow ? 'PUT' : 'DELETE' }),
      onQueryStarted: ({ username }, { dispatch, queryFulfilled }) => {
        queryFulfilled.then(
          ({ data }) => {
            dispatch(profileApi.util.updateQueryData('getProfile', username, () => data));
            dispatch(
              profileApi.util.updateQueryData('getRecommendations', undefined, (people) => {
                const person = people.find((one) => one.username === username);
                if (person) person.followed = data.followed;
              }),
            );
          },
          () => {},
        );
      },
    }),
  }),
});

const showProfile = (profile: Profile) => (dispatch: AppDispatch) =>
  shownAs(profile).forEach((username) => dispatch(profileApi.util.updateQueryData('getProfile', username, () => profile)));

export const {
  useGetProfileQuery,
  useGetGridInfiniteQuery,
  useGetPeopleInfiniteQuery,
  useGetRecommendationsQuery,
  useUpdateProfileMutation,
  useChangeAvatarMutation,
  useFollowMutation,
} = profileApi;