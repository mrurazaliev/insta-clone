import { showReactions, type Post } from '@/features/posts/api';
import { baseApi } from '@/shared/api/base-api';
import type { AppDispatch, RootState } from '@/shared/store/store';

export type Comment = {
  id: string;
  // username
  author: string;
  // a link that works for 15 minutes
  authorAvatar: string | null;
  text: string;
  createdAt: string;
  likes: number;
  // by the person who looks
  liked: boolean;
  mayDelete: boolean;
  // the comment that this one answers
  parentId: string | null;
  // how many there are
  answers: number;
};

// one part of the comments, from new to old; `count` is of all of them
type CommentsPart = { count: number; comments: Comment[]; next: string | null };

type AnswersPart = { comments: Comment[]; next: string | null };

type Likes = Pick<Post, 'likes' | 'liked'>;
type Saved = { data?: Likes; error?: unknown };

const addressOf = (postId: string) => `posts/${encodeURIComponent(postId)}`;

// Stories have requests with similar names in the same `baseApi`, so these say that they are about posts.
export const reactionsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    savePostLike: build.mutation<Likes, { id: string; liked: boolean }>({
      query: ({ id, liked }) => ({ url: `${addressOf(id)}/like`, method: liked ? 'PUT' : 'DELETE' }),
    }),
    savePostCommentLike: build.mutation<Likes, { postId: string; id: string; liked: boolean }>({
      query: ({ postId, id, liked }) => ({ url: `${addressOf(postId)}/comments/${id}/like`, method: liked ? 'PUT' : 'DELETE' }),
    }),
    // asked for anew each time the page of a post is opened
    getPostComments: build.infiniteQuery<CommentsPart, string, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ queryArg, pageParam }) => `${addressOf(queryArg)}/comments${pageParam ? `?after=${encodeURIComponent(pageParam)}` : ''}`,
      keepUnusedDataFor: 0,
    }),
    // from old to new
    getPostCommentAnswers: build.infiniteQuery<AnswersPart, { postId: string; id: string }, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (part) => part.next ?? undefined },
      query: ({ queryArg: { postId, id }, pageParam }) =>
        `${addressOf(postId)}/comments/${id}/answers${pageParam ? `?after=${encodeURIComponent(pageParam)}` : ''}`,
      keepUnusedDataFor: 0,
    }),
    // the same `requestId` never makes a second comment (ADR-0013)
    createPostComment: build.mutation<Comment, { postId: string; requestId: string; text: string; answerTo?: string }>({
      query: ({ postId, ...body }) => ({ url: `${addressOf(postId)}/comments`, method: 'POST', body }),
    }),
    // a comment that is already deleted is no error
    deletePostComment: build.mutation<null, { postId: string; id: string }>({
      query: ({ postId, id }) => ({ url: `${addressOf(postId)}/comments/${id}`, method: 'DELETE' }),
    }),
  }),
});

export const {
  useGetPostCommentsInfiniteQuery,
  useGetPostCommentAnswersInfiniteQuery,
  useCreatePostCommentMutation,
  useDeletePostCommentMutation,
} = reactionsApi;

// the last wish about each post or comment whose like is being saved: all places that show it share it
const wishes = new Map<string, boolean>();

// The heart changes at once. Requests about one thing go one after another, so the last wish wins on the server too.
// Comes back with the error when the like was not saved.
export async function changeLike(id: string, { liked, likes }: Likes, show: (now: Likes) => void, save: (liked: boolean) => Promise<Saved>) {
  show({ liked: !liked, likes: likes + (liked ? -1 : 1) });

  const isSaving = wishes.has(id);
  wishes.set(id, !liked);
  if (isSaving) return;

  let saved: Likes = { liked, likes };
  let problem: unknown;
  while (!problem && wishes.get(id) !== saved.liked) {
    const { data, error } = await save(!saved.liked);
    if (data) saved = data;
    else problem = error;
  }
  wishes.delete(id);
  // the numbers of the server: others like it too
  show(saved);
  return problem;
}

export const toggleLike = (post: Post) => (dispatch: AppDispatch) =>
  changeLike(
    post.id,
    post,
    ({ liked, likes }) => dispatch(showReactions(post.id, { liked, likes })),
    (liked) => dispatch(reactionsApi.endpoints.savePostLike.initiate({ id: post.id, liked })),
  );

export const toggleCommentLike = (postId: string, comment: Comment) => (dispatch: AppDispatch) =>
  changeLike(
    comment.id,
    comment,
    ({ liked, likes }) => dispatch(changeComment(postId, comment, { liked, likes })),
    (liked) => dispatch(reactionsApi.endpoints.savePostCommentLike.initiate({ postId, id: comment.id, liked })),
  );

// These change the open list of comments without asking the server. Done twice, they change it once.

const changeComments = (postId: string, change: (parts: CommentsPart[]) => void) => (dispatch: AppDispatch, getState: () => RootState) => {
  const loaded = reactionsApi.endpoints.getPostComments.select(postId)(getState()).data?.pages.length;
  const apply = (parts?: number) =>
    dispatch(
      reactionsApi.util.updateQueryData('getPostComments', postId, (list) => {
        if (parts) {
          list.pages.splice(parts);
          list.pageParams.splice(parts);
        }
        change(list.pages);
      }),
    );
  apply();
  // A part that is on its way will come back with the old list. Nobody knows whether its number already has
  // the change in it, so it is taken away and asked for again.
  void dispatch(reactionsApi.util.getRunningQueryThunk('getPostComments', postId))?.then(() => apply(loaded));
};

const isIn = (parts: { comments: Comment[] }[], id: string) => parts.some((part) => part.comments.some((comment) => comment.id === id));

// The same for the answers to one comment, if they are loaded.
const changeAnswers = (postId: string, id: string, change: (parts: AnswersPart[]) => void) => (dispatch: AppDispatch) => {
  const place = { postId, id };
  const apply = () => dispatch(reactionsApi.util.updateQueryData('getPostCommentAnswers', place, ({ pages }) => change(pages)));
  apply();
  // a part that is on its way brings the old list with it
  void dispatch(reactionsApi.util.getRunningQueryThunk('getPostCommentAnswers', place))?.then(apply);
};

// a comment stands in the list of the post, an answer in that of its comment
const changeComment = (postId: string, { id, parentId }: Comment, change: Partial<Comment>) => (dispatch: AppDispatch) => {
  const apply = (parts: { comments: Comment[] }[]) => {
    const comment = parts.flatMap((part) => part.comments).find((one) => one.id === id);
    if (comment) Object.assign(comment, change);
  };
  if (parentId) return dispatch(changeAnswers(postId, parentId, apply));

  const applyToList = () => dispatch(reactionsApi.util.updateQueryData('getPostComments', postId, ({ pages }) => apply(pages)));
  applyToList();
  void dispatch(reactionsApi.util.getRunningQueryThunk('getPostComments', postId))?.then(applyToList);
};

// One answer more or less: the new numbers are counted once, so setting them twice changes nothing.
const countAnswers = (postId: string, parentId: string, by: number) => (dispatch: AppDispatch, getState: () => RootState) => {
  const parts = reactionsApi.endpoints.getPostComments.select(postId)(getState()).data?.pages ?? [];
  const count = (parts.at(-1)?.count ?? 0) + by;
  const answers = (parts.flatMap((part) => part.comments).find(({ id }) => id === parentId)?.answers ?? 0) + by;
  dispatch(
    changeComments(postId, (list) => {
      for (const part of list) {
        part.count = count;
        for (const comment of part.comments) if (comment.id === parentId) comment.answers = answers;
      }
    }),
  );
};

export const showNewComment = (postId: string, comment: Comment) => (dispatch: AppDispatch, getState: () => RootState) => {
  if (comment.parentId) {
    dispatch(countAnswers(postId, comment.parentId, 1));
    dispatch(
      changeAnswers(postId, comment.parentId, (parts) => {
        if (!isIn(parts, comment.id)) parts.at(-1)?.comments.push(comment);
      }),
    );
    return;
  }
  dispatch(
    changeComments(postId, (parts) => {
      if (isIn(parts, comment.id)) return;
      parts[0]?.comments.unshift(comment);
      for (const part of parts) part.count += 1;
    }),
  );
  // a list that could not be loaded has no place for the comment: ask for it again
  if (!reactionsApi.endpoints.getPostComments.select(postId)(getState()).data) {
    void dispatch(reactionsApi.endpoints.getPostComments.initiate(postId, { subscribe: false, forceRefetch: true }));
  }
};

// The answers to a comment go with it.
export const hideComment = (postId: string, { id, parentId, answers }: Comment) => (dispatch: AppDispatch) => {
  if (parentId) {
    dispatch(countAnswers(postId, parentId, -1));
    dispatch(
      changeAnswers(postId, parentId, (parts) => {
        for (const part of parts) part.comments = part.comments.filter((answer) => answer.id !== id);
      }),
    );
    return;
  }
  dispatch(
    changeComments(postId, (parts) => {
      if (!isIn(parts, id)) return;
      for (const part of parts) {
        part.comments = part.comments.filter((comment) => comment.id !== id);
        part.count -= 1 + answers;
      }
    }),
  );
};
