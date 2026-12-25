'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { showReactions, type Post } from '@/features/posts/api';
import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { useWaking } from '@/shared/lib/use-waking';
import { useAppDispatch } from '@/shared/store/hooks';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Spinner } from '@/shared/ui/spinner';
import { WakingMessage } from '@/shared/ui/waking-message';
import { hideComment, showNewComment, useGetPostCommentsInfiniteQuery } from '../api';
import { CommentForm } from './comment-form';
import { CommentItem } from './comment-item';
import { commentsId } from './comments-place';
import { DeleteComment } from './delete-comment';

const isGone = (error: unknown) => errorData(error).code === 'not_found';

// The comments under a post on its page: the field for a new one, then the list from new to old.
export function Comments({ post: { id: postId, comments: known } }: { post: Post }) {
  const t = useT();
  const dispatch = useAppDispatch();
  const request = useGetPostCommentsInfiniteQuery(postId);
  const { data, error, isError, isFetching, hasNextPage, fetchNextPage } = request;
  const comments = useMemo(() => data?.pages.flatMap((part) => part.comments) ?? [], [data]);
  const count = data?.pages.at(-1)?.count;
  const { list, furthest } = useFurthestSeen<HTMLUListElement>(comments);
  const section = useRef<HTMLElement>(null);
  // the comment that the person is asked about
  const [chosenId, setChosenId] = useState<string>();
  // one's own comment that was just sent
  const [sentId, setSentId] = useState<string>();

  const wantsMore = hasNextPage && furthest >= comments.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  // it is the first one, and the list can be scrolled far down
  useEffect(() => {
    if (sentId) list.current?.firstElementChild?.scrollIntoView({ block: 'nearest' });
  }, [list, sentId]);

  // the list knows a newer number than the post
  useEffect(() => {
    if (count !== undefined) dispatch(showReactions(postId, { comments: count }));
  }, [dispatch, postId, count]);

  // the browser looked for this place before the post was loaded
  useEffect(() => {
    if (window.location.hash !== `#${commentsId}`) return;
    section.current?.scrollIntoView();
    section.current?.focus({ preventScroll: true });
  }, []);

  return (
    <section
      ref={section}
      id={commentsId}
      tabIndex={-1}
      aria-labelledby={`${commentsId}-title`}
      className="mx-auto w-full max-w-[470px] border-t outline-none"
    >
      <h2 id={`${commentsId}-title`} className="px-3 pt-3 text-sm font-semibold">
        {t('comment.count', { n: count ?? known })}
      </h2>
      <CommentForm
        postId={postId}
        onSent={(comment) => {
          dispatch(showNewComment(postId, comment));
          setSentId(comment.id);
        }}
      />
      {!data && isGone(error) ? (
        <p className="px-3 py-10 text-center text-sm">{t('post.unavailable')}</p>
      ) : (
        // an error does not take away what is already shown
        <LoadState request={{ ...request, isError: isError && !data }}>
          {() => (
            <>
              {comments.length === 0 && !hasNextPage && <p className="px-3 py-10 text-center text-sm">{t('comment.none')}</p>}
              <ul ref={list}>
                {comments.map((comment) => (
                  <CommentItem key={comment.id} comment={comment} onDelete={() => setChosenId(comment.id)} />
                ))}
              </ul>
              <ListEnd request={request} />
            </>
          )}
        </LoadState>
      )}
      {chosenId && (
        <DeleteComment
          postId={postId}
          id={chosenId}
          onClose={() => setChosenId(undefined)}
          onGone={() => {
            setChosenId(undefined);
            dispatch(hideComment(postId, chosenId));
            // the button that asked is gone; the question lets the focus out once it has closed
            setTimeout(() => section.current?.focus({ preventScroll: true }));
          }}
        />
      )}
    </section>
  );
}

// What stands under the last comment: the next part on its way, or its error.
function ListEnd({ request }: { request: ReturnType<typeof useGetPostCommentsInfiniteQuery> }) {
  const t = useT();
  const { error, isError, isFetching, isFetchingNextPage, isFetchNextPageError, fetchNextPage, refetch } = request;
  const waking = useWaking(isFetchingNextPage);

  if (waking) return <WakingMessage className="px-3 py-6 text-sm" />;
  if (isFetchingNextPage) return <Spinner className="mx-auto my-4 size-5" />;
  if (!isError || isFetching) return null;
  if (isGone(error)) return <p className="px-3 py-6 text-center text-sm">{t('post.unavailable')}</p>;
  return <LoadError error={error} onRetry={isFetchNextPageError ? fetchNextPage : refetch} className="min-h-0 py-6" />;
}
