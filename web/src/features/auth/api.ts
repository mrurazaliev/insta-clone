import type { Account } from '@/shared/api/account-api';
import { baseApi } from '@/shared/api/base-api';
import type { Preferences } from '@/shared/store/preferences-slice';
import type { RegisterValues } from './schema';

export const authApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    register: build.mutation<Account, RegisterValues & Preferences>({
      query: (body) => ({ url: 'auth/register', method: 'POST', body }),
    }),
  }),
});

export const { useRegisterMutation } = authApi;
