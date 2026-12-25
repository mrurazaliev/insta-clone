'use client';

import { useId, useImperativeHandle, useRef } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { photoTypes } from '@/shared/lib/photo-file';
import { isTooLong } from '@/shared/lib/text-rules';
import { useLeaveQuestion } from '@/shared/lib/use-leave-question';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { FilesButton } from '@/shared/ui/files-button';
import { WakingMessage } from '@/shared/ui/waking-message';
import type { Chat, Message } from '../api';
import { ChosenPhoto } from './chosen-photo';
import { useSendMessage } from './use-send-message';

// `leave` does what it is given, after a question when a text or a photo would be lost
export type LeaveHandle = { leave: (go: () => void) => void };

type Props = {
  chat: Chat;
  // the chat stands in a window, and whoever closes it calls `leave`; without it the form holds the page
  leaveRef?: React.Ref<LeaveHandle>;
  onSent: (message: Message) => void;
};

// The field for a new message, under the chat.
export function MessageForm({ chat, leaveRef, onSent }: Props) {
  const t = useT();
  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const { typed, setTyped, text, photo, choosePhoto, dropPhoto, refused, reading, send, discard, state, waking, error } = useSendMessage(
    chat.username,
    chat.messages,
    onSent,
  );
  const { ask, isAsking, stay, leave } = useLeaveQuestion(!!text || !!photo, { holdsPage: !leaveRef });
  useImperativeHandle(leaveRef, () => ({ leave: ask }));
  const tooLong = isTooLong(typed);
  const isIdle = state === 'idle';

  return (
    <footer className="flex shrink-0 flex-col gap-2 border-t p-3">
      <ChangeError error={error} failed="error.send" />
      {refused && (
        <p role="alert" className="text-center text-sm wrap-anywhere text-danger">
          {t(`create.${refused.reason}`, { file: refused.file })}
        </p>
      )}
      {waking && <WakingMessage className="text-sm" />}
      {photo && <ChosenPhoto preview={photo.preview} disabled={!isIdle} onRemove={dropPhoto} />}
      <div className="flex items-center gap-2">
        <label htmlFor={id} className="mr-auto text-sm text-muted-foreground">
          {t('chat.field')}
        </label>
        <FilesButton
          accept={photoTypes}
          variant="ghost"
          onFiles={([file]) => file && void choosePhoto(file)}
          reading={reading}
          disabled={!isIdle || reading}
        >
          {t('chat.choosePhoto')}
        </FilesButton>
      </div>
      <div className="flex items-end gap-2">
        <textarea
          ref={field}
          id={id}
          rows={2}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          readOnly={!isIdle}
          aria-invalid={tooLong}
          aria-describedby={`${id}-error`}
          className="min-w-0 flex-1 resize-none rounded-lg border bg-muted px-3 py-2 text-base outline-none read-only:opacity-60 focus-visible:ring-2 focus-visible:ring-ring"
        />
        <Button
          disabled={!isIdle || reading || (!photo && (!text || tooLong))}
          aria-busy={!isIdle}
          onClick={async () => {
            if (await send()) field.current?.focus();
          }}
        >
          {t('chat.send')}
        </Button>
      </div>
      {tooLong && (
        <p id={`${id}-error`} className="text-sm text-danger">
          {t('chat.long')}
        </p>
      )}
      {isAsking && (
        <Confirm
          question={t('post.discard')}
          action={t('action.discard')}
          locked={state === 'sending'}
          onConfirm={() => {
            leave();
            discard();
          }}
          onCancel={stay}
        />
      )}
    </footer>
  );
}
