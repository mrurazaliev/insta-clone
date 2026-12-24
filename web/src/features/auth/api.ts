import type { Account } from '@/shared/api/account-api';
import { baseApi } from '@/shared/api/base-api';
import type { Preferences } from '@/shared/store/preferences-slice';
import type { LoginValues, RegisterValues } from './schema';

export const authApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    login: build.mutation<Account, LoginValues>({
      query: (body) => ({ url: 'auth/login', method: 'POST', body }),
    }),
    register: build.mutation<Account, RegisterValues & Preferences>({
      query: (body) => ({ url: 'auth/register', method: 'POST', body }),
    }),
  }),
});

export const { useLoginMutation, useRegisterMutation } = authApi;
