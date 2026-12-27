import { baseApi } from '@/shared/api/base-api';

// `joined` is a month, as 2026-12
type About = { username: string; avatar: string | null; joined: string };

const aboutApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAbout: build.query<About, string>({ query: (username) => `profiles/${encodeURIComponent(username)}/about` }),
  }),
});

export const { useGetAboutQuery } = aboutApi;
