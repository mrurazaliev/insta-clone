import type { Account } from '@/shared/api/account-api';
import { baseApi } from '@/shared/api/base-api';
import type { LoginValues } from '@/features/auth/schema';

export type HeldAccount = { username: string; avatar: string | null; current: boolean };

const accountsApi = baseApi.enhanceEndpoints({ addTagTypes: ['Accounts'] }).injectEndpoints({
  endpoints: (build) => ({
    getAccounts: build.query<{ accounts: HeldAccount[] }, void>({
      query: () => 'auth/accounts',
      providesTags: ['Accounts'],
    }),
    addAccount: build.mutation<Account, LoginValues>({
      query: (body) => ({ url: 'auth/accounts', method: 'POST', body }),
      invalidatesTags: (answer) => (answer ? ['Accounts'] : []),
    }),
    switchAccount: build.mutation<Account, { username: string }>({
      query: (body) => ({ url: 'auth/switch', method: 'POST', body }),
      invalidatesTags: (answer) => (answer ? ['Accounts'] : []),
    }),
    removeAccount: build.mutation<null, string>({
      query: (username) => ({ url: `auth/accounts/${encodeURIComponent(username)}`, method: 'DELETE' }),
      invalidatesTags: (_answer, error) => (error ? [] : ['Accounts']),
    }),
  }),
});

export const { useGetAccountsQuery, useAddAccountMutation, useSwitchAccountMutation, useRemoveAccountMutation } = accountsApi;
