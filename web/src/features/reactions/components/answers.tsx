'use client';

import { useMemo } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useWaking } from '@/shared/lib/use-waking';
import { Button } from '@/shared/ui/button';
import { LoadError } from '@/shared/ui/load-error';
import { Spinner } from '@/shared/ui/spinner';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useGetPostCommentAnswersInfiniteQuery, type Comment } from '../api';

type Props = {
  postId: string;
  comment: Comment;
  isOpen: boolean;
  onToggle: () => void;
  children: (answer: Comment) => React.ReactNode;
};

// The answers to one comment, folded until they are asked for.
export function Answers({ postId, comment, isOpen, onToggle, children }: Props) {
  const t = useT();

  return (
    <div className="pl-11">
      <Button variant="ghost" aria-expanded={isOpen} onClick={onToggle} className="h-8 px-2 text-xs text-muted-foreground">
        {isOpen ? t('comment.hideAnswers') : t('comment.showAnswers', { n: comment.answers })}
      </Button>
      {isOpen && <AnswerList postId={postId} id={comment.id}>{children}</AnswerList>}
    </div>
  );
}

function AnswerList({ postId, id, children }: { postId: string; id: string; children: Props['children'] }) {
  const t = useT();
  const { data, error, isError, isFetching, hasNextPage, isFetchNextPageError, fetchNextPage, refetch } =
    useGetPostCommentAnswersInfiniteQuery({ postId, id });
  const waking = useWaking(isFetching);
  const answers = useMemo(() => {
    const all = data?.pages.flatMap((part) => part.comments) ?? [];
    // one's own new answer is shown before the part it belongs to is loaded
    return all.filter((answer, i) => all.findLastIndex((one) => one.id === answer.id) === i);
  }, [data]);

  return (
    <>
      <ul>{answers.map(children)}</ul>
      {waking && <WakingMessage className="py-2 text-sm" />}
      {isFetching && !waking && <Spinner className="mx-auto my-2 size-5" />}
      {isError && !isFetching && (
        <LoadError error={error} onRetry={isFetchNextPageError ? fetchNextPage : refetch} className="min-h-0 py-2 text-sm" />
      )}
      {hasNextPage && !isFetching && !isError && (
        <Button variant="ghost" onClick={() => fetchNextPage()} className="h-8 px-2 text-xs text-muted-foreground">
          {t('comment.moreAnswers')}
        </Button>
      )}
    </>
  );
}
