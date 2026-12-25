import { baseApi } from '@/shared/api/base-api';

// `avatar` is a link that works for 15 minutes; `more` says that there are others, who are not in the list
type Found = { people: { username: string; name: string; avatar: string | null }[]; more: boolean };

export const searchApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    searchPeople: build.query<Found, string>({ query: (text) => `search?text=${encodeURIComponent(text)}` }),
  }),
});

export const { useSearchPeopleQuery } = searchApi;
