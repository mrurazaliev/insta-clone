'use client';

import { useEffect, useId, useImperativeHandle, useRef, useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import type { StoryMessageProps } from '@/shared/lib/between-features';
import { useT } from '@/shared/lib/i18n/use-t';
import { sendOnEnter } from '@/shared/lib/send-on-enter';
import { cleanText, isTooLong } from '@/shared/lib/text-rules';
import { useLeaveWarning } from '@/shared/lib/use-leave-warning';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useSendMessageMutation } from '../api';

// A text about a Story, for the chat with its author. It stays in the field until the server has saved it.
export function StoryMessageForm({ ref, author, storyId, onClose }: StoryMessageProps) {
  const t = useT();
  const id = useId();
  const [sendMessage] = useSendMessageMutation();
  const { run, state, waking } = useChange();
  const field = useRef<HTMLTextAreaElement>(null);
  // by text: when an answer was lost, the same text again does not make a second message (009-AC18)
  const requestIds = useRef(new Map<string, string>());
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<unknown>();
  const [isAsking, setIsAsking] = useState(false);

  // after the panel has put the focus on its first button
  useEffect(() => {
    const timer = setTimeout(() => field.current?.focus());
    return () => clearTimeout(timer);
  }, []);

  const text = cleanText(typed);
  const tooLong = isTooLong(typed);
  const isIdle = state === 'idle';
  const maySend = !!text && !tooLong && isIdle;
  useLeaveWarning(!!text);

  const tryClose = () => {
    if (text) setIsAsking(true);
    return !text;
  };
  useImperativeHandle(ref, () => ({ tryClose }));

  const send = async () => {
    if (!maySend) return;
    setError(undefined);
    const requestId = requestIds.current.get(text) ?? crypto.randomUUID();
    requestIds.current.set(text, requestId);
    const result = await run(() => sendMessage({ username: author, requestId, story: storyId, text }));
    if (!result) return;
    if (result.error) setError(result.error);
    else onClose();
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
      className="flex flex-col gap-2 p-4"
    >
      <label htmlFor={id} className="text-sm text-muted-foreground">
        {t('chat.aboutStory')}
      </label>
      <textarea
        id={id}
        ref={field}
        rows={4}
        enterKeyHint="send"
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        onKeyDown={sendOnEnter}
        readOnly={!isIdle}
        aria-invalid={tooLong}
        aria-describedby={`${id}-error`}
        className="resize-none rounded-lg border bg-muted px-3 py-2 text-base outline-none read-only:opacity-60 focus-visible:ring-2 focus-visible:ring-ring"
      />
      <p id={`${id}-error`} className="text-sm text-danger">
        {tooLong && t('chat.long')}
      </p>
      {errorData(error).code === 'attachment_gone' ? (
        <p role="alert" className="text-center text-sm text-danger">
          {t('story.unavailable')}
        </p>
      ) : (
        <ChangeError error={error} failed="error.send" />
      )}
      {waking && <WakingMessage className="text-sm" />}
      <Button type="submit" disabled={!maySend} aria-busy={!isIdle}>
        {t('chat.send')}
      </Button>
      {isAsking && (
        <Confirm
          question={t('post.discard')}
          action={t('action.discard')}
          locked={state === 'sending'}
          onConfirm={onClose}
          onCancel={() => setIsAsking(false)}
        />
      )}
    </form>
  );
}
