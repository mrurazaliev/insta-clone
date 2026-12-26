'use client';

import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useDeleteMessageMutation } from '../api';
import { dropMessage } from '../merge-changes';
import type { ChangeChat } from './use-reaction';

// The button beside one's own message, the question and the deleting.
export function DeleteMessage({ id, changeChat }: { id: string; changeChat: ChangeChat }) {
  const t = useT();
  const [isAsking, setIsAsking] = useState(false);
  const [deleteMessage] = useDeleteMessageMutation();
  const { run, cancel, state, waking } = useChange();
  const [error, setError] = useState<unknown>();
  const locked = state === 'sending';

  const confirm = async () => {
    setError(undefined);
    const result = await run(() => deleteMessage(id));
    if (!result) return;
    if (result.error) setError(result.error);
    else changeChat((chat) => dropMessage(chat, id));
  };

  const close = () => {
    cancel();
    setError(undefined);
    setIsAsking(false);
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t('chat.delete')}
        title={t('chat.delete')}
        onClick={() => setIsAsking(true)}
        className="size-8 shrink-0 rounded-full text-muted-foreground"
      >
        <Trash2 aria-hidden className="size-4" />
      </Button>
      {isAsking && (
        <Confirm
          question={t('chat.deleteQuestion')}
          action={t('action.delete')}
          locked={locked}
          waiting={state === 'waiting'}
          onConfirm={confirm}
          onCancel={() => !locked && close()}
        >
          <ChangeError error={error} failed="post.deleteFailed" />
          {waking && <WakingMessage className="text-sm" />}
        </Confirm>
      )}
    </>
  );
}
