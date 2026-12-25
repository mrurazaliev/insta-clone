'use client';

import { useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useDeleteStoryMutation } from '../api';

type Props = { id: string; onClose: () => void; onDeleted: () => void };

// The question before a Story is deleted, and the deleting.
export function DeleteStory({ id, onClose, onDeleted }: Props) {
  const t = useT();
  const [deleteStory] = useDeleteStoryMutation();
  const { run, state, waking } = useChange();
  const [error, setError] = useState<unknown>();
  const locked = state === 'sending';

  const confirm = async () => {
    setError(undefined);
    const result = await run(() => deleteStory(id));
    if (!result) return;
    // it is gone already: that is what was asked for
    if (result.error && errorData(result.error).code !== 'not_found') return setError(result.error);
    onDeleted();
  };

  return (
    <Confirm
      question={t('story.deleteQuestion')}
      action={t('action.delete')}
      locked={locked}
      waiting={state === 'waiting'}
      onConfirm={confirm}
      onCancel={() => !locked && onClose()}
    >
      <ChangeError error={error} failed="post.deleteFailed" />
      {waking && <WakingMessage className="text-sm" />}
    </Confirm>
  );
}
