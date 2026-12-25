import { baseApi } from '@/shared/api/base-api';
import type { ProfileValues } from './schema';

export type Profile = { username: string; name: string; bio: string };

export const profileApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getMyProfile: build.query<Profile, void>({ query: () => 'profiles' }),
    updateProfile: build.mutation<Profile, ProfileValues>({
      query: (body) => ({ url: 'profiles', method: 'PATCH', body }),
      // the saved profile is shown at once, without asking for it again
      onQueryStarted: (_, { dispatch, queryFulfilled }) => {
        queryFulfilled.then(
          ({ data }) => dispatch(profileApi.util.updateQueryData('getMyProfile', undefined, () => data)),
          () => {}, // the form shows the error
        );
      },
    }),
  }),
});

export const { useGetMyProfileQuery, useUpdateProfileMutation } = profileApi;