'use client';

import { useState } from 'react';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useDeletePostCommentMutation, type Comment } from '../api';

type Props = { postId: string; comment: Comment; onClose: () => void; onGone: () => void };

// The question before a comment is deleted, and the deleting.
export function DeleteComment({ postId, comment, onClose, onGone }: Props) {
  const t = useT();
  const [deleteComment] = useDeletePostCommentMutation();
  const { run, state, waking } = useChange();
  const [error, setError] = useState<unknown>();
  const locked = state === 'sending';

  const confirm = async () => {
    setError(undefined);
    const result = await run(() => deleteComment({ postId, id: comment.id }));
    if (!result) return;
    if (result.error) setError(result.error);
    else onGone();
  };

  return (
    <Confirm
      question={t(comment.answers ? 'comment.deleteWithAnswers' : 'comment.deleteQuestion')}
      action={t('action.delete')}
      locked={locked}
      waiting={state === 'waiting'}
      onConfirm={confirm}
      onCancel={() => !locked && onClose()}
    >
      <ChangeError error={error} failed="post.deleteFailed" gone="post.unavailable" />
      {waking && <WakingMessage className="text-sm" />}
    </Confirm>
  );
}
