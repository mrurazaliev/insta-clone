'use client';

import { useImperativeHandle, useState } from 'react';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useDeleteCommentMutation } from '../api';
import type { PanelHandle } from './panel';

type Props = { ref: React.Ref<PanelHandle>; storyId: string; id: string; onClose: () => void; onGone: () => void };

// The question before a comment is deleted, and the deleting.
export function DeleteComment({ ref, storyId, id, onClose, onGone }: Props) {
  const t = useT();
  const [deleteComment] = useDeleteCommentMutation();
  const { run, state, waking } = useChange();
  const [error, setError] = useState<unknown>();
  const locked = state === 'sending';

  useImperativeHandle(ref, () => ({ tryClose: () => !locked }));

  const confirm = async () => {
    setError(undefined);
    const result = await run(() => deleteComment({ storyId, id }));
    if (!result) return;
    if (result.error) setError(result.error);
    else onGone();
  };

  return (
    <Confirm
      question={t('comment.deleteQuestion')}
      action={t('action.delete')}
      locked={locked}
      waiting={state === 'waiting'}
      onConfirm={confirm}
      onCancel={() => !locked && onClose()}
    >
      <ChangeError error={error} failed="post.deleteFailed" gone="story.unavailable" />
      {waking && <WakingMessage className="text-sm" />}
    </Confirm>
  );
}
