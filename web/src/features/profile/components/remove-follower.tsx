'use client';

import { useState } from 'react';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useRemoveFollowerMutation } from '../api';

type Props = { owner: string; username: string; onRemoved: () => void };

// The button beside one of my followers, and its question.
export function RemoveFollower({ owner, username, onRemoved }: Props) {
  const t = useT();
  const [removeFollower] = useRemoveFollowerMutation();
  const { run, cancel, state, waking } = useChange();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<unknown>();
  const locked = state === 'sending';

  const close = () => {
    if (locked) return;
    cancel();
    setError(undefined);
    setAsking(false);
  };

  const remove = async () => {
    setError(undefined);
    const result = await run(() => removeFollower({ owner, username }));
    if (!result) return;
    if (result.error) setError(result.error);
    else onRemoved();
  };

  return (
    <>
      <Button variant="ghost" className="bg-muted" aria-label={t('followers.removeOne', { name: username })} onClick={() => setAsking(true)}>
        {t('followers.remove')}
      </Button>
      {asking && (
        <Confirm
          question={t('followers.removeQuestion', { name: username })}
          action={t('followers.remove')}
          locked={locked}
          waiting={state === 'waiting'}
          onConfirm={remove}
          onCancel={close}
        >
          <ChangeError error={error} failed="error.save" />
          {waking && <WakingMessage className="text-sm" />}
        </Confirm>
      )}
    </>
  );
}
