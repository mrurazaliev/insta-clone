import { reelsApi } from '@/features/reels/api';
import { baseApi } from '@/shared/api/base-api';
import type { AppDispatch, RootState } from '@/shared/store/store';
import type { Shape } from '@/shared/lib/photo-shapes';

type PostVideo = { link: string; hasSound: boolean };

export type Post = {
  id: string;
  // username
  author: string;
  // a link like those of the photos
  authorAvatar: string | null;
  own: boolean;
  likes: number;
  // by the person who looks
  liked: boolean;
  comments: number;
  reposts: number;
  // by the person who looks
  reposted: boolean;
  // by the person who looks; nobody else knows it
  saved: boolean;
  // only in the feed: who of those I follow reposted it last, and how many more did
  repostedBy?: { username: string; others: number } | null;
  shape: Shape;
  caption: string;
  createdAt: string;
  // links that work for 15 minutes, in order
  photos: string[];
  // in the same order: a slide with a video has its cover among the photos
  videos: (PostVideo | null)[];
  // of a Reel, whose `photos` hold its cover; the link works for 15 minutes too
  video: PostVideo | null;
};

type FeedPart = { posts: Post[]; next: string | null };

type NewPost = Pick<Post, 'shape' | 'caption' | 'photos'> & { requestId: string };

const postAddress = (id: string) => `posts/${encodeURIComponent(id)}`;

export const postsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // the place where the next part starts comes with each part, `null` at the end
    getFeed: build.infiniteQuery<FeedPart, void, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ pageParam }) => (pageParam ? `feed?after=${encodeURIComponent(pageParam)}` : 'feed'),
    }),
    getPost: build.query<Post, string>({ query: postAddress }),
    // the same request for a photo or a video whose link has expired: its failure must not touch the post on the screen
    getNewLinks: build.query<Pick<Post, 'photos' | 'videos'>, string>({ query: postAddress }),
    sendPhoto: build.mutation<{ id: string }, { photo: Blob; shape: Shape }>({
      query: ({ photo, shape }) => ({ url: `photos?shape=${shape}`, method: 'POST', body: photo, timeout: 60_000 }),
    }),
    // the video of a sent photo, which becomes its cover
    sendVideo: build.mutation<{ id: string }, { photo: string; video: Blob }>({
      query: ({ photo, video }) => ({ url: `photos/${photo}/video`, method: 'POST', body: video, timeout: 120_000 }),
    }),
    // `photos` are the ids of sent photos; the same `requestId` never makes a second post (ADR-0013)
    createPost: build.mutation<Post, NewPost>({ query: (body) => ({ url: 'posts', method: 'POST', body }) }),
    updateCaption: build.mutation<Post, { id: string; caption: string }>({
      query: ({ id, caption }) => ({ url: postAddress(id), method: 'PATCH', body: { caption } }),
    }),
    // a post that is already deleted is no error
    deletePost: build.mutation<null, string>({ query: (id) => ({ url: postAddress(id), method: 'DELETE' }) }),
  }),
});

export const {
  useGetFeedInfiniteQuery,
  useGetPostQuery,
  useSendPhotoMutation,
  useSendVideoMutation,
  useCreatePostMutation,
  useUpdateCaptionMutation,
  useDeletePostMutation,
} = postsApi;

// These change the posts shown on this tab without asking the server. A feature with a list of posts adds it here.

const changeFeed = (change: (pages: FeedPart[]) => void) => (dispatch: AppDispatch) => {
  const apply = () => dispatch(postsApi.util.updateQueryData('getFeed', undefined, ({ pages }) => change(pages)));
  apply();
  // a part of the feed that is on its way will come back with the old list
  void dispatch(postsApi.util.getRunningQueryThunk('getFeed', undefined))?.then(apply);
};

// Every list of whole posts: the feed and the section «Reels».
const changeLists = (change: (pages: FeedPart[]) => void) => (dispatch: AppDispatch) => {
  dispatch(changeFeed(change));
  const apply = () => dispatch(reelsApi.util.updateQueryData('getReels', undefined, ({ pages }) => change(pages)));
  apply();
  void dispatch(reelsApi.util.getRunningQueryThunk('getReels', undefined))?.then(apply);
};

const removeFrom = (pages: FeedPart[], id: string) => {
  for (const part of pages) part.posts = part.posts.filter((post) => post.id !== id);
};

export const showNewPost = (post: Post) => (dispatch: AppDispatch, getState: () => RootState) => {
  dispatch(
    changeFeed((pages) => {
      // a repeated sending gives a post that can already be there
      removeFrom(pages, post.id);
      pages[0]?.posts.unshift(post);
    }),
  );
  // Home that could not be loaded has no list to put the post into: ask for it again (005-AC80)
  if (!postsApi.endpoints.getFeed.select()(getState()).data) {
    void dispatch(postsApi.endpoints.getFeed.initiate(undefined, { subscribe: false, forceRefetch: true }));
  }
};

export const hidePost = (id: string) => changeLists((pages) => removeFrom(pages, id));

export const showCaption = (id: string, caption: string) => (dispatch: AppDispatch) => {
  const change = (post?: Post) => {
    if (post) post.caption = caption;
  };
  dispatch(changeLists((pages) => change(pages.flatMap((part) => part.posts).find((post) => post.id === id))));
  dispatch(postsApi.util.updateQueryData('getPost', id, change));
};

// The likes, the reposts and the number of comments, as the server or the person has changed them (006-AC5).
export const showReactions = (id: string, reactions: Partial<Pick<Post, 'likes' | 'liked' | 'comments' | 'reposts' | 'reposted' | 'saved'>>) => (dispatch: AppDispatch) => {
  const change = (post?: Post) => void (post && Object.assign(post, reactions));
  dispatch(changeLists((pages) => change(pages.flatMap((part) => part.posts).find((post) => post.id === id))));

  const changePage = () => dispatch(postsApi.util.updateQueryData('getPost', id, change));
  changePage();
  // an answer that is on its way was read before the change
  void dispatch(postsApi.util.getRunningQueryThunk('getPost', id))?.then(changePage);
};
