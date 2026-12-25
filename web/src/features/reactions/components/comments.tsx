'use client';

import { Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { showReactions, type Post } from '@/features/posts/api';
import { errorData } from '@/shared/api/api-error';
import { useLocale, useT } from '@/shared/lib/i18n/use-t';
import { timeAgo } from '@/shared/lib/time-ago';
import { useFurthestSeen } from '@/shared/lib/use-furthest-seen';
import { useWaking } from '@/shared/lib/use-waking';
import { useAppDispatch } from '@/shared/store/hooks';
import { Avatar } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import { LoadError } from '@/shared/ui/load-error';
import { LoadState } from '@/shared/ui/load-state';
import { Spinner } from '@/shared/ui/spinner';
import { WakingMessage } from '@/shared/ui/waking-message';
import { hideComment, showNewComment, useGetPostCommentsInfiniteQuery, type Comment } from '../api';
import { CommentForm } from './comment-form';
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

  const wantsMore = hasNextPage && furthest >= comments.length - 3 && !isFetching && !isError;
  useEffect(() => {
    if (wantsMore) void fetchNextPage();
  }, [wantsMore, fetchNextPage]);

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
      <CommentForm postId={postId} onSent={(comment) => dispatch(showNewComment(postId, comment))} />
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

function CommentItem({ comment, onDelete }: { comment: Comment; onDelete: () => void }) {
  const { author, authorAvatar, text, createdAt, mayDelete } = comment;
  const t = useT();
  const [locale] = useLocale();
  const [now] = useState(() => new Date());
  const date = new Date(createdAt);

  return (
    <li className="flex items-start gap-1 py-2 pr-1 pl-3 text-sm">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Link href={`/${author}`} prefetch={false} className="flex min-w-0 items-center gap-2 rounded-sm font-semibold hover:underline">
            <Avatar username={author} link={authorAvatar} className="size-8" />
            <span className="truncate">{author}</span>
          </Link>
          <time dateTime={createdAt} title={date.toLocaleString(locale)} className="shrink-0 text-xs text-muted-foreground">
            {timeAgo(date, now, locale)}
          </time>
        </div>
        <p className="pl-10 wrap-anywhere whitespace-pre-wrap">{text}</p>
      </div>
      {mayDelete && (
        <Button variant="ghost" size="icon" aria-label={t('comment.delete')} title={t('comment.delete')} onClick={onDelete} className="shrink-0">
          <Trash2 aria-hidden className="size-4" />
        </Button>
      )}
    </li>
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
