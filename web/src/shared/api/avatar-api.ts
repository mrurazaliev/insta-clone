import { baseApi } from './base-api';

export const avatarApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // the request of a profile for an avatar whose link has expired: its failure must not touch the profile on the screen
    getNewAvatar: build.query<string | null, string>({
      query: (username) => `profiles/${encodeURIComponent(username)}`,
      transformResponse: ({ avatar }: { avatar: string | null }) => avatar,
    }),
  }),
});
