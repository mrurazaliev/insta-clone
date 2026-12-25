import { baseApi } from '@/shared/api/base-api';
import type { ProfileValues } from './schema';

export type Profile = {
  username: string;
  name: string;
  bio: string;
  followers: number;
  following: number;
  // whether I follow this person
  followed: boolean;
  mine: boolean;
};

const address = (username: string) => `profiles/${encodeURIComponent(username)}`;

// my own profile is asked for without a username on /profile
const shownAs = (profile: Profile) => (profile.mine ? [undefined, profile.username] : [profile.username]);

// The answer to a change is the new profile: it is shown at once. The error is shown where the change was made.
export const profileApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getProfile: build.query<Profile, string | undefined>({
      query: (username) => (username ? address(username) : 'profiles'),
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

export const { useGetProfileQuery, useUpdateProfileMutation, useFollowMutation } = profileApi;