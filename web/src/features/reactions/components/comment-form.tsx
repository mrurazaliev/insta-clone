'use client';

import { useId, useRef, useState } from 'react';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { cleanText, isTooLong } from '@/shared/lib/text-rules';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useCreatePostCommentMutation, type Comment } from '../api';

// The field for a new comment. The text stays in it until the server has saved it.
export function CommentForm({ postId, onSent }: { postId: string; onSent: (comment: Comment) => void }) {
  const t = useT();
  const id = useId();
  const [createComment] = useCreatePostCommentMutation();
  const { run, state, waking } = useChange();
  const field = useRef<HTMLTextAreaElement>(null);
  // by text: when an answer was lost, the same text again does not make a second comment (006-AC9)
  const requestIds = useRef(new Map<string, string>());
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<unknown>();

  const text = cleanText(typed);
  const tooLong = isTooLong(typed);
  const isIdle = state === 'idle';

  const send = async () => {
    setError(undefined);
    const requestId = requestIds.current.get(text) ?? crypto.randomUUID();
    requestIds.current.set(text, requestId);

    const result = await run(() => createComment({ postId, requestId, text }));
    if (!result) return;
    setError(result.error);
    if (!result.data) return;
    // the same words sent once more are another comment
    requestIds.current.delete(text);
    setTyped('');
    field.current?.focus();
    onSent(result.data);
  };

  return (
    <div className="flex flex-col gap-2 p-3">
      <label htmlFor={id} className="text-sm text-muted-foreground">
        {t('comment.field')}
      </label>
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
        <Button disabled={!text || tooLong || !isIdle} onClick={send}>
          {t('comment.send')}
        </Button>
      </div>
      <p id={`${id}-error`} className="text-sm text-danger">
        {tooLong && t('comment.long')}
      </p>
      <ChangeError error={error} failed="error.send" gone="post.unavailable" />
      {waking && <WakingMessage className="text-sm" />}
    </div>
  );
}
