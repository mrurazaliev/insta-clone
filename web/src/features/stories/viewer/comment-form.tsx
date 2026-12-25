'use client';

import { useId, useImperativeHandle, useRef, useState } from 'react';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { sendOnEnter } from '@/shared/lib/send-on-enter';
import { cleanText, isTooLong } from '@/shared/lib/text-rules';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useCreateCommentMutation, type Comment } from '../api';
import type { PanelHandle } from './panel';

type Props = {
  ref: React.Ref<PanelHandle>;
  storyId: string;
  onSent: (comment: Comment) => void;
  // the person agreed to lose the text
  onDiscard: () => void;
};

// The field for a new comment. The text stays in it until the server has saved it.
export function CommentForm({ ref, storyId, onSent, onDiscard }: Props) {
  const t = useT();
  const id = useId();
  const [createComment] = useCreateCommentMutation();
  const { run, state, waking } = useChange();
  const field = useRef<HTMLTextAreaElement>(null);
  // by text: when an answer was lost, the same text again does not make a second comment (010-AC82)
  const requestIds = useRef(new Map<string, string>());
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<unknown>();
  const [isAsking, setIsAsking] = useState(false);

  const text = cleanText(typed);
  const tooLong = isTooLong(typed);
  const isIdle = state === 'idle';
  const maySend = !!text && !tooLong && isIdle;

  const tryClose = () => {
    if (state === 'sending') return false;
    if (text) setIsAsking(true);
    return !text;
  };
  useImperativeHandle(ref, () => ({ tryClose }));

  const send = async () => {
    if (!maySend) return;
    setError(undefined);
    const requestId = requestIds.current.get(text) ?? crypto.randomUUID();
    requestIds.current.set(text, requestId);

    const result = await run(() => createComment({ storyId, requestId, text }));
    if (!result) return;
    setError(result.error);
    if (!result.data) return;
    // it was sent while the question was open
    setIsAsking(false);
    // the same words sent once more are another comment
    requestIds.current.delete(text);
    setTyped('');
    field.current?.focus();
    onSent(result.data);
  };

  return (
    <footer className="flex shrink-0 flex-col gap-2 border-t p-3">
      <ChangeError error={error} failed="error.send" gone="story.unavailable" />
      {waking && <WakingMessage className="text-sm" />}
      <label htmlFor={id} className="text-sm text-muted-foreground">
        {t('comment.field')}
      </label>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
        className="flex items-end gap-2"
      >
        <textarea
          ref={field}
          id={id}
          rows={2}
          enterKeyHint="send"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          onKeyDown={sendOnEnter}
          readOnly={!isIdle}
          aria-invalid={tooLong}
          aria-describedby={`${id}-error`}
          className="min-w-0 flex-1 resize-none rounded-lg border bg-muted px-3 py-2 text-base outline-none read-only:opacity-60 focus-visible:ring-2 focus-visible:ring-ring"
        />
        <Button type="submit" disabled={!maySend}>
          {t('comment.send')}
        </Button>
      </form>
      <p id={`${id}-error`} className="text-sm text-danger">
        {tooLong && t('comment.long')}
      </p>
      {isAsking && (
        <Confirm
          question={t('post.discard')}
          action={t('action.discard')}
          locked={state === 'sending'}
          onConfirm={onDiscard}
          onCancel={() => setIsAsking(false)}
        />
      )}
    </footer>
  );
}
