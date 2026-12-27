'use client';

import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { showReactions, type Post } from '@/features/posts/api';
import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { useWaking } from '@/shared/lib/use-waking';
import { cn } from '@/shared/lib/utils';
import { useAppDispatch } from '@/shared/store/hooks';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Spinner } from '@/shared/ui/spinner';
import { WakingMessage } from '@/shared/ui/waking-message';
import { hideComment, showNewComment, useGetPostCommentsInfiniteQuery, type Comment } from '../api';
import { Answers } from './answers';
import { CommentForm } from './comment-form';
import { CommentItem } from './comment-item';
import { commentsId } from './comments-place';
import { DeleteComment } from './delete-comment';

const isGone = (error: unknown) => errorData(error).code === 'not_found';

type Props = {
  post: Pick<Post, 'id' | 'comments'>;
  // of the field for a new comment
  field: RefObject<HTMLTextAreaElement | null>;
  // stands before the comments and scrolls with them
  caption?: React.ReactNode;
  // the row of buttons: above the comments on a phone, between them and the field on a wider screen
  actions?: React.ReactNode;
  // in a panel only the list scrolls at every width, and the field is round
  inPanel?: boolean;
  className?: string;
};

// The comments from new to old and the field for a new one. With a height of its own only the list scrolls;
// on a phone the page scrolls and the field lies over the bottom of the screen.
export function Comments({ post: { id: postId, comments: known }, field, caption, actions, inPanel, className }: Props) {
  const t = useT();
  const dispatch = useAppDispatch();
  const request = useGetPostCommentsInfiniteQuery(postId);
  const { data, error, isError, isFetching, hasNextPage, fetchNextPage } = request;
  const comments = useMemo(() => data?.pages.flatMap((part) => part.comments) ?? [], [data]);
  const count = data?.pages.at(-1)?.count;
  const { list, furthest } = useFurthestSeen<HTMLUListElement>(comments);
  const section = useRef<HTMLElement>(null);
  // the comment that the person is asked about
  const [chosen, setChosen] = useState<Comment>();
  // one's own comment that was just sent
  const [sentId, setSentId] = useState<string>();
  // the comment or the answer that is being answered
  const [answered, setAnswered] = useState<Comment>();
  // the comments whose answers are shown
  const [unfolded, setUnfolded] = useState<string[]>([]);

  const wantsMore = hasNextPage && furthest >= comments.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

  // the list knows a newer number than the post
  useEffect(() => {
    if (count !== undefined) dispatch(showReactions(postId, { comments: count }));
  }, [dispatch, postId, count]);

  useEffect(() => {
    if (window.location.hash === `#${commentsId}`) field.current?.focus();
  }, [field]);

  const itemOf = (comment: Comment) => ({
    postId,
    comment,
    isNew: comment.id === sentId,
    onAnswer: () => {
      setAnswered(comment);
      field.current?.focus();
    },
    onDelete: () => setChosen(comment),
  });
  const toggle = (id: string) => setUnfolded((ids) => (ids.includes(id) ? ids.filter((one) => one !== id) : [...ids, id]));

  return (
    <section
      ref={section}
      tabIndex={-1}
      aria-labelledby={`${commentsId}-title`}
      className={cn('flex min-h-0 flex-col outline-none', className)}
    >
      <h2 id={`${commentsId}-title`} className="sr-only">
        {t('comment.count', { n: count ?? known })}
      </h2>
      {actions && <div className="shrink-0 md:order-1 md:border-t">{actions}</div>}
      <div className={cn('pb-16 md:min-h-0 md:flex-1 md:overflow-y-auto md:pb-0', inPanel && 'min-h-0 flex-1 overflow-y-auto overscroll-contain pb-0')}>
        {caption && <div className="px-3 pt-1 pb-3 text-sm md:pt-3">{caption}</div>}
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
                    <CommentItem {...itemOf(comment)} key={comment.id}>
                      {comment.answers > 0 && (
                        <Answers postId={postId} comment={comment} isOpen={unfolded.includes(comment.id)} onToggle={() => toggle(comment.id)}>
                          {(answer) => <CommentItem {...itemOf(answer)} key={answer.id} />}
                        </Answers>
                      )}
                    </CommentItem>
                  ))}
                </ul>
                <ListEnd request={request} />
              </>
            )}
          </LoadState>
        )}
      </div>
      <CommentForm
        postId={postId}
        field={field}
        inPanel={inPanel}
        answered={answered}
        onCancelAnswer={() => setAnswered(undefined)}
        onSent={(comment) => {
          dispatch(showNewComment(postId, comment));
          setSentId(comment.id);
          setAnswered(undefined);
          const { parentId } = comment;
          if (parentId) setUnfolded((ids) => [...ids.filter((id) => id !== parentId), parentId]);
        }}
      />
      {chosen && (
        <DeleteComment
          postId={postId}
          comment={chosen}
          onClose={() => setChosen(undefined)}
          onGone={() => {
            setChosen(undefined);
            dispatch(hideComment(postId, chosen));
            // nobody is answered any more; what is written stays
            if (answered && [answered.id, answered.parentId].includes(chosen.id)) setAnswered(undefined);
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
