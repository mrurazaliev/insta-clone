import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Locale } from '@/shared/lib/i18n';
import type { Theme } from '@/shared/lib/theme';

export type Preferences = { locale: Locale; theme: Theme };

const preferencesSlice = createSlice({
  name: 'preferences',
  initialState: { locale: 'en', theme: 'device' } as Preferences,
  reducers: {
    setLocale: (state, action: PayloadAction<Locale>) => {
      state.locale = action.payload;
    },
    setTheme: (state, action: PayloadAction<Theme>) => {
      state.theme = action.payload;
    },
  },
});

export const { setLocale, setTheme } = preferencesSlice.actions;
export const preferencesReducer = preferencesSlice.reducer;
