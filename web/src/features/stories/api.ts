import { baseApi } from '@/shared/api/base-api';
import type { AppDispatch } from '@/shared/store/store';

// a person named on the frame, and where the centre of the sticker is, in % of the frame
export type Mention = { username: string; x: number; y: number };

export type Story = {
  id: string;
  kind: 'photo' | 'video';
  // of the empty place around the picture
  color: string;
  createdAt: string;
  mentions: Mention[];
  // by the person who looks
  liked: boolean;
  comments: number;
  // only for the author
  views?: number;
};

// `own` says that the person has active Stories; the authors are those with Stories not seen yet
export type TrayPart = { own: boolean; authors: string[]; next: string | null };

// the Stories of one author that this person may see now, from old to new
export type AuthorStories = { author: string; own: boolean; stories: Story[] };

// They work for 15 minutes; `cover` is `null` for a photo.
export type Links = { file: string; cover: string | null };

// one part of those who have seen a Story, from the last to the first; the numbers are of all of them
export type ViewersPart = { views: number; likes: number; viewers: { username: string; liked: boolean }[]; next: string | null };

// `cover` is the first frame of a video
type NewStory = Pick<Story, 'color' | 'mentions'> & { requestId: string; file: string; cover?: string };

const partOf = (address: string, after: string | null) => (after ? `${address}?after=${encodeURIComponent(after)}` : address);

export const storiesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // the place where the next part starts comes with each part, `null` at the end
    getTray: build.infiniteQuery<TrayPart, void, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ pageParam }) => (pageParam ? `tray?after=${encodeURIComponent(pageParam)}` : 'tray'),
    }),
    // the viewer keeps them itself; an answer from before would show what is already watched
    getStories: build.query<AuthorStories, string>({ query: (author) => `stories?author=${encodeURIComponent(author)}`, keepUnusedDataFor: 0 }),
    getLinks: build.query<Links, string>({ query: (id) => `stories/${id}/links`, keepUnusedDataFor: 0 }),
    recordView: build.mutation<null, string>({ query: (id) => ({ url: `stories/${id}/view`, method: 'PUT' }) }),
    sendStoryPhoto: build.mutation<{ id: string }, Blob>({
      query: (body) => ({ url: 'story-files?kind=photo', method: 'POST', body, timeout: 60_000 }),
    }),
    sendStoryVideo: build.mutation<{ id: string }, Blob>({
      query: (body) => ({ url: 'story-files?kind=video', method: 'POST', body, timeout: 120_000 }),
    }),
    // up to 8 names that begin with `start`
    getUsernames: build.query<string[], { start: string; without: string[] }>({
      query: ({ start, without }) => ({ url: 'usernames', params: { start, without: without.join(',') } }),
      transformResponse: ({ usernames }: { usernames: string[] }) => usernames,
    }),
    // `file` is the id of a sent file; the same `requestId` never makes a second Story (ADR-0013)
    createStory: build.mutation<Story, NewStory>({ query: (body) => ({ url: 'stories', method: 'POST', body }) }),
    deleteStory: build.mutation<null, string>({ query: (id) => ({ url: `stories/${id}`, method: 'DELETE' }) }),
    saveLike: build.mutation<null, { id: string; liked: boolean }>({
      query: ({ id, liked }) => ({ url: `stories/${id}/like`, method: liked ? 'PUT' : 'DELETE' }),
    }),
    // asked for anew each time the list is opened
    getViewers: build.infiniteQuery<ViewersPart, string, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ queryArg, pageParam }) => partOf(`stories/${queryArg}/viewers`, pageParam),
      keepUnusedDataFor: 0,
    }),
  }),
});

export const {
  useGetTrayInfiniteQuery,
  useGetStoriesQuery,
  useGetUsernamesQuery,
  useSendStoryPhotoMutation,
  useSendStoryVideoMutation,
  useCreateStoryMutation,
  useDeleteStoryMutation,
  useSaveLikeMutation,
  useGetViewersInfiniteQuery,
} = storiesApi;

// An author can come again with the next part, when they deleted their newest Story meanwhile.
export const authorsIn = (parts: TrayPart[]) => [...new Set(parts.flatMap((part) => part.authors))];

// These change the row on this tab without asking the server.

const changeTray = (change: (parts: TrayPart[]) => void) => (dispatch: AppDispatch) => {
  const apply = () => dispatch(storiesApi.util.updateQueryData('getTray', undefined, ({ pages }) => change(pages)));
  apply();
  // a row that is on its way was read before the change
  void dispatch(storiesApi.util.getRunningQueryThunk('getTray', undefined))?.then(apply);
};

// the ring around «Your story» (010-AC25)
export const showOwnRing = () => changeOwnRing(true);
// one's own last Story was deleted (010-AC91)
export const hideOwnRing = () => changeOwnRing(false);

const changeOwnRing = (own: boolean) =>
  changeTray((parts) => {
    if (parts[0]) parts[0].own = own;
  });

// nobody else changes their place (010-AC3)
export const hideAuthors = (names: string[]) =>
  changeTray((parts) => {
    for (const part of parts) part.authors = part.authors.filter((author) => !names.includes(author));
  });
