import { baseApi } from './base-api';

// `avatar` is a link that works for 15 minutes; `more` says that there are others, who are not in the list
type Found = { people: Person[]; more: boolean };
export type Person = { username: string; name: string; avatar: string | null };

// for the section «Search» and for the choice of whom to write to
export const searchApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    searchPeople: build.query<Found, string>({ query: (text) => `search?text=${encodeURIComponent(text)}` }),
  }),
});

export const { useSearchPeopleQuery } = searchApi;
