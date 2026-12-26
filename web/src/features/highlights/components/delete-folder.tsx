'use client';

import { useState } from 'react';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { useDeleteHighlightMutation } from '../api';

export function DeleteFolder({ id, onGone, onClose }: { id: string; onGone: () => void; onClose: () => void }) {
  const t = useT();
  const [remove] = useDeleteHighlightMutation();
  const { run, state } = useChange();
  const [error, setError] = useState<unknown>();

  const confirm = async () => {
    setError(undefined);
    const result = await run(() => remove(id));
    if (!result) return;
    setError(result.error);
    if (!result.error) onGone();
  };

  return (
    <Confirm
      question={t('highlights.deleteQuestion')}
      action={t('highlights.delete')}
      locked={state === 'sending'}
      waiting={state === 'waiting'}
      onConfirm={() => void confirm()}
      onCancel={onClose}
    >
      <ChangeError error={error} failed="highlights.failed" gone="highlights.unavailable" />
    </Confirm>
  );
}
