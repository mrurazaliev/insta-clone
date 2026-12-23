import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Locale } from '@/shared/lib/i18n';

export type Preferences = { locale: Locale };

const preferencesSlice = createSlice({
  name: 'preferences',
  initialState: { locale: 'en' } as Preferences,
  reducers: {
    setLocale: (state, action: PayloadAction<Locale>) => {
      state.locale = action.payload;
    },
  },
});

export const { setLocale } = preferencesSlice.actions;
export const preferencesReducer = preferencesSlice.reducer;
