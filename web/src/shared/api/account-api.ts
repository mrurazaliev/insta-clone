import type { Locale } from '@/shared/lib/i18n';
import type { Theme } from '@/shared/lib/theme';
import { baseApi, wakeServer } from './base-api';

export type Account = { username: string; locale: Locale; theme: Theme };

// One's own account. Until sections have data of their own, each asks for it: the answer says
// whether the server works, whether the session is alive, and who this is.
export const accountApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAccount: build.query<Account, void>({ query: () => 'account' }),
    // the same question on the screens for guests; base-api.ts knows this name
    getVisitor: build.query<Account, void>({ query: () => 'account' }),
    updateAccount: build.mutation<Account, Partial<Pick<Account, 'locale' | 'theme'>>>({
      query: (body) => ({ url: 'account', method: 'PATCH', body }),
    }),
    // the wait before a change, for those who can cancel it (plan 003, D6)
    wake: build.mutation<null, void>({
      queryFn: async (_, api, extra) => {
        const error = await wakeServer(api, extra);
        return error ? { error } : { data: null };
      },
    }),
    // base-api.ts knows this name: an ended session is not an error here
    logout: build.mutation<null, void>({ query: () => ({ url: 'auth/logout', method: 'POST' }) }),
  }),
});

export const { useGetAccountQuery, useGetVisitorQuery, useLogoutMutation, useUpdateAccountMutation, useWakeMutation } =
  accountApi;
