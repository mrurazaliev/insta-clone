import { baseApi } from '@/shared/api/base-api';

export type Profile = { username: string; name: string; bio: string };

export const profileApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getMyProfile: build.query<Profile, void>({ query: () => 'profiles' }),
  }),
});

export const { useGetMyProfileQuery } = profileApi;