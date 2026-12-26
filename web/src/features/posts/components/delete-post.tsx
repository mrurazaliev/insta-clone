'use client';

import { useImperativeHandle, useState } from 'react';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useDeletePostMutation } from '../api';
import type { WindowHandle } from './post-windows';

type Props = { ref: React.Ref<WindowHandle>; id: string; onClose: () => void; onGone: () => void };

// The question before a post is deleted, and the deleting.
export function DeletePost({ ref, id, onClose, onGone }: Props) {
  const t = useT();
  const [deletePost] = useDeletePostMutation();
  const { run, state, waking } = useChange();
  const [error, setError] = useState<unknown>();
  // the window stays until the page of the post is left
  const [isDeleted, setIsDeleted] = useState(false);
  const locked = state === 'sending' || isDeleted;

  useImperativeHandle(ref, () => ({ tryClose: () => !locked }));

  const confirm = async () => {
    setError(undefined);
    const result = await run(() => deletePost(id));
    if (!result) return;
    setError(result.error);
    if (result.error) return;
    setIsDeleted(true);
    onGone();
  };

  return (
    <Confirm
      question={t('post.deleteQuestion')}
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
