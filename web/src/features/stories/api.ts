import { baseApi } from '@/shared/api/base-api';
import type { AppDispatch, RootState } from '@/shared/store/store';

// a person named on the frame, and where the centre of the sticker is, in % of the frame
export type Mention = { username: string; x: number; y: number };

export type Story = {
  id: string;
  kind: 'photo' | 'video' | 'post';
  // of the empty place around the picture
  color: string;
  createdAt: string;
  // a signed link that works for 15 minutes; `null` when a post Story has no picture left
  picture: string | null;
  mentions: Mention[];
  // by the person who looks
  liked: boolean;
  comments: number;
  // only for the author
  views?: number;
};

// Every avatar is a link that works for 15 minutes, `null` when there is none.
type Person = { username: string; avatar: string | null };

// `own` says that the person has active Stories; the authors are those with Stories not seen yet
export type TrayPart = { own: boolean; ownAvatar: string | null; authors: Person[]; next: string | null };

// the Stories of one author that this person may see now, from old to new
export type AuthorStories = { author: string; authorAvatar: string | null; own: boolean; stories: Story[] };

// what a Story shows of a post; the photo of a video is its cover
export type PostCard = { id: string; username: string; photo: string; isVideo: boolean };

// They work for 15 minutes; `cover` is `null` for a photo, and a post that this person may not see any more is `null`.
export type Links = { file: string; cover: string | null } | { post: PostCard | null };

// one part of those who have seen a Story, from the last to the first; the numbers are of all of them
export type ViewersPart = { views: number; likes: number; viewers: (Person & { liked: boolean })[]; next: string | null };

export type Comment = { id: string; author: string; authorAvatar: string | null; text: string; createdAt: string; mayDelete: boolean };

// one part of the comments, from new to old; `count` is of all of them
export type CommentsPart = { count: number; comments: Comment[]; next: string | null };

// `cover` is the first frame of a video
type NewStory = { requestId: string } & ((Pick<Story, 'color' | 'mentions'> & { file: string; cover?: string }) | { post: string });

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
    // one Story from a chat, with its links: `getLinks` gives none for a watched one (plan 009, D9)
    getStoryOfMessage: build.query<AuthorStories & { links: Links }, string>({
      query: (messageId) => `messages/${messageId}/story`,
      transformResponse: ({ story, ...rest }: Omit<AuthorStories, 'stories'> & { story: Story; links: Links }) => ({ ...rest, stories: [story] }),
      keepUnusedDataFor: 0,
    }),
    // the same card as in the Story, or why this post cannot be shared
    getPostCard: build.query<PostCard, string>({ query: (id) => `posts/${id}/story-card`, keepUnusedDataFor: 0 }),
    recordView: build.mutation<null, string>({ query: (id) => ({ url: `stories/${id}/view`, method: 'PUT' }), invalidatesTags: ['Profile'] }),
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
    deleteStory: build.mutation<null, string>({ query: (id) => ({ url: `stories/${id}`, method: 'DELETE' }), invalidatesTags: ['Profile'] }),
    saveLike: build.mutation<null, { id: string; liked: boolean }>({
      query: ({ id, liked }) => ({ url: `stories/${id}/like`, method: liked ? 'PUT' : 'DELETE' }),
    }),
    // asked for anew each time the list is opened
    getViewers: build.infiniteQuery<ViewersPart, string, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ queryArg, pageParam }) => partOf(`stories/${queryArg}/viewers`, pageParam),
      keepUnusedDataFor: 0,
    }),
    getComments: build.infiniteQuery<CommentsPart, string, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ queryArg, pageParam }) => partOf(`stories/${queryArg}/comments`, pageParam),
      keepUnusedDataFor: 0,
    }),
    // the same `requestId` never makes a second comment
    createComment: build.mutation<Comment, { storyId: string; requestId: string; text: string }>({
      query: ({ storyId, ...body }) => ({ url: `stories/${storyId}/comments`, method: 'POST', body }),
    }),
    // a comment that is already deleted is no error
    deleteComment: build.mutation<null, { storyId: string; id: string }>({
      query: ({ storyId, id }) => ({ url: `stories/${storyId}/comments/${id}`, method: 'DELETE' }),
    }),
  }),
});

export const {
  useGetTrayInfiniteQuery,
  useGetStoriesQuery,
  useGetStoryOfMessageQuery,
  useGetPostCardQuery,
  useGetUsernamesQuery,
  useSendStoryPhotoMutation,
  useSendStoryVideoMutation,
  useCreateStoryMutation,
  useDeleteStoryMutation,
  useSaveLikeMutation,
  useGetViewersInfiniteQuery,
  useGetCommentsInfiniteQuery,
  useCreateCommentMutation,
  useDeleteCommentMutation,
} = storiesApi;

// An author can come again with the next part, when they deleted their newest Story meanwhile.
export const authorsIn = (parts: TrayPart[]) => [
  ...new Map(parts.flatMap((part) => part.authors.map((author) => [author.username, author] as const))).values(),
];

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
    for (const part of parts) part.authors = part.authors.filter(({ username }) => !names.includes(username));
  });

// These change the open list of comments without asking the server. Done twice, they change it once.

const changeComments = (storyId: string, change: (parts: CommentsPart[]) => void) => (dispatch: AppDispatch) => {
  const apply = () => dispatch(storiesApi.util.updateQueryData('getComments', storyId, ({ pages }) => change(pages)));
  apply();
  // A part that is on its way will come back with the old list. Nobody knows whether its number is old too,
  // so the list is asked for once more.
  void dispatch(storiesApi.util.getRunningQueryThunk('getComments', storyId))?.then(() => {
    apply();
    askAgain(dispatch, storyId);
  });
};

const askAgain = (dispatch: AppDispatch, storyId: string) =>
  void dispatch(storiesApi.endpoints.getComments.initiate(storyId, { subscribe: false, forceRefetch: true }));

const isIn = (parts: CommentsPart[], id: string) => parts.some((part) => part.comments.some((comment) => comment.id === id));

export const showNewComment = (storyId: string, comment: Comment) => (dispatch: AppDispatch, getState: () => RootState) => {
  dispatch(
    changeComments(storyId, (parts) => {
      if (isIn(parts, comment.id)) return;
      parts[0]?.comments.unshift(comment);
      for (const part of parts) part.count += 1;
    }),
  );
  // a list that could not be loaded has no place for the comment: ask for it again
  if (!storiesApi.endpoints.getComments.select(storyId)(getState()).data) askAgain(dispatch, storyId);
};

export const hideComment = (storyId: string, id: string) =>
  changeComments(storyId, (parts) => {
    if (!isIn(parts, id)) return;
    for (const part of parts) {
      part.comments = part.comments.filter((comment) => comment.id !== id);
      part.count -= 1;
    }
  });
