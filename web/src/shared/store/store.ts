import { configureStore } from '@reduxjs/toolkit';
import { preferencesReducer, type Preferences } from './preferences-slice';

// A new store for every visit: on the server one shared store would mix visitors up.
export function makeStore(preferences: Preferences) {
  return configureStore({
    reducer: { preferences: preferencesReducer },
    preloadedState: { preferences },
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
