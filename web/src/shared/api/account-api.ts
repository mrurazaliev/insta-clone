import type { Locale } from '@/shared/lib/i18n';
import type { Theme } from '@/shared/lib/theme';
import { baseApi } from './base-api';

export type Account = { username: string; locale: Locale; theme: Theme };

// One's own account. Until sections have data of their own, each asks for it: the answer says
// whether the server works, whether the session is alive, and who this is.
export const accountApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAccount: build.query<Account, void>({ query: () => 'account' }),
  }),
});

export const { useGetAccountQuery } = accountApi;
