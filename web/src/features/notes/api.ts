import { baseApi } from '@/shared/api/base-api';

export type Audience = 'mutual' | 'close';
export type Song = { id: string; title: string; author: string; seconds: number };
export type Note = {
  id: string;
  username: string;
  name: string;
  avatar: string | null;
  text: string | null;
  song: Song | null;
  createdAt: string;
  // only in one's own
  audience?: Audience;
};

export const longestNote = 60;

export const notesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getNotes: build.query<{ mine: Note | null; notes: Note[] }, void>({ query: () => 'notes' }),
    // of one person, for the profile; an error when there is none for me
    getNote: build.query<Note, string>({ query: (username) => `notes/${encodeURIComponent(username)}`, keepUnusedDataFor: 0 }),
    // the same `requestId` again changes nothing
    saveNote: build.mutation<Note, { requestId: string; text?: string; song?: string; audience: Audience }>({
      query: (body) => ({ url: 'notes', method: 'PUT', body }),
      onQueryStarted: (_, { dispatch, queryFulfilled }) => {
        queryFulfilled.then(({ data }) => dispatch(showMine(data)), () => {});
      },
    }),
    getSongs: build.query<{ songs: Song[] }, void>({ query: () => 'songs' }),
    deleteNote: build.mutation<null, void>({
      query: () => ({ url: 'notes', method: 'DELETE' }),
      onQueryStarted: (_, { dispatch, queryFulfilled }) => {
        queryFulfilled.then(() => dispatch(showMine(null)), () => {});
      },
    }),
  }),
});

const showMine = (note: Note | null) =>
  notesApi.util.updateQueryData('getNotes', undefined, (notes) => {
    notes.mine = note;
  });

export const { useGetNotesQuery, useGetNoteQuery, useGetSongsQuery, useSaveNoteMutation, useDeleteNoteMutation } = notesApi;
