import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { baseApi } from '@/shared/api/base-api';
import { preferencesReducer, type Preferences } from './preferences-slice';
import { serverReducer } from './server-slice';

// A new store for every visit: on the server one shared store would mix visitors up.
export function makeStore(preferences: Preferences) {
  const store = configureStore({
    reducer: { preferences: preferencesReducer, server: serverReducer, [baseApi.reducerPath]: baseApi.reducer },
    preloadedState: { preferences },
    middleware: (getDefault) => getDefault().concat(baseApi.middleware),
  });

  // lets the queries know when the internet returns
  setupListeners(store.dispatch);

  return store;
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
