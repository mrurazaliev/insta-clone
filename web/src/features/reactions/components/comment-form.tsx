'use client';

import { useId, useRef, useState, type RefObject } from 'react';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { sendOnEnter } from '@/shared/lib/send-on-enter';
import { cleanText, isTooLong } from '@/shared/lib/text-rules';
import { Button } from '@/shared/ui/button';
import { useLeaveQuestion } from '@/shared/lib/use-leave-question';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useCreatePostCommentMutation, type Comment } from '../api';

type Props = { postId: string; field: RefObject<HTMLTextAreaElement | null>; onSent: (comment: Comment) => void };

// The field for a new comment. The text stays in it until the server has saved it.
export function CommentForm({ postId, field, onSent }: Props) {
  const t = useT();
  const id = useId();
  const [createComment] = useCreatePostCommentMutation();
  const { run, state, waking } = useChange();
  // by text: when an answer was lost, the same text again does not make a second comment (006-AC9)
  const requestIds = useRef(new Map<string, string>());
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<unknown>();

  const text = cleanText(typed);
  const { isAsking, stay, leave } = useLeaveQuestion(!!text);
  const tooLong = isTooLong(typed);
  const isIdle = state === 'idle';
  const maySend = !!text && !tooLong && isIdle;

  const send = async () => {
    if (!maySend) return;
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
    <div className="sticky bottom-(--below-field,0px) flex shrink-0 flex-col gap-2 border-t bg-background px-3 py-2 md:static md:order-2">
      <div className="flex items-end gap-2">
        <textarea
          ref={field}
          aria-label={t('comment.field')}
          placeholder={t('comment.placeholder')}
          rows={1}
          enterKeyHint="send"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          onKeyDown={(event) => sendOnEnter(event, send)}
          readOnly={!isIdle}
          aria-invalid={tooLong}
          aria-describedby={`${id}-error`}
          className="field-sizing-content max-h-28 min-w-0 flex-1 resize-none rounded-lg bg-transparent px-2 py-1.5 text-base outline-none placeholder:text-muted-foreground read-only:opacity-60 focus-visible:ring-2 focus-visible:ring-ring"
        />
        <Button variant="ghost" disabled={!maySend} onClick={send} className="px-2">
          {t('comment.publish')}
        </Button>
      </div>
      {tooLong && (
        <p id={`${id}-error`} className="text-sm text-danger">
          {t('comment.long')}
        </p>
      )}
      <ChangeError error={error} failed="error.send" gone="post.unavailable" />
      {waking && <WakingMessage className="text-sm" />}
      {isAsking && (
        <Confirm
          question={t('post.discard')}
          action={t('action.discard')}
          locked={state === 'sending'}
          onConfirm={() => {
            leave();
            setTyped('');
          }}
          onCancel={stay}
        />
      )}
    </div>
  );
}
