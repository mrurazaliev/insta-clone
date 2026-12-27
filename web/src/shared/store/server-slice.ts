import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

// What is known about the server, which falls asleep after 15 minutes without requests (ADR-0011).
export type ServerState = {
  // when it last answered; 0 when the last request got no answer
  answeredAt: number;
  // when the person last opened a section
  openedAt: number;
  // how many requests are waiting for it now, and since when
  waits: number;
  waitingSince: number;
  // the first requests of the page have their answers: the splash has gone
  opened: boolean;
};

const serverSlice = createSlice({
  name: 'server',
  initialState: { answeredAt: 0, openedAt: 0, waits: 0, waitingSince: 0, opened: false } as ServerState,
  reducers: {
    answered: (state, action: PayloadAction<number>) => {
      state.answeredAt = action.payload;
    },
    // a request sent before the last answer proves nothing
    notAnswered: (state, { payload: sentAt }: PayloadAction<number>) => {
      if (state.answeredAt <= sentAt) state.answeredAt = 0;
    },
    sectionOpened: (state, action: PayloadAction<number>) => {
      state.openedAt = action.payload;
    },
    pageOpened: (state) => {
      state.opened = true;
    },
    waitStarted: (state, action: PayloadAction<number>) => {
      if (state.waits === 0) state.waitingSince = action.payload;
      state.waits += 1;
    },
    waitEnded: (state) => {
      state.waits -= 1;
    },
  },
});

export const { answered, notAnswered, sectionOpened, pageOpened, waitStarted, waitEnded } = serverSlice.actions;
export const serverReducer = serverSlice.reducer;

const awakeFor = 10 * 60_000;

// True while the server cannot have fallen asleep: a change is sent to it without a wait.
export const isAwake = ({ answeredAt }: ServerState) => Date.now() - answeredAt < awakeFor;
