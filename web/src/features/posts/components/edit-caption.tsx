'use client';

import { useImperativeHandle, useRef, useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { cleanText, isTooLong } from '@/shared/lib/text-rules';
import { useAppDispatch } from '@/shared/store/hooks';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { Dialog } from '@/shared/ui/dialog';
import { WakingMessage } from '@/shared/ui/waking-message';
import { showCaption, useUpdateCaptionMutation, type Post } from '../api';
import { CaptionField } from './caption-field';
import type { WindowHandle } from './post-windows';

type Props = {
  ref: React.Ref<WindowHandle>;
  post: Post;
  onClose: () => void;
  // the post was deleted in another tab
  onGone: () => void;
};

// The window with the caption of one's own post.
export function EditCaption({ ref, post, onClose, onGone }: Props) {
  const t = useT();
  const dispatch = useAppDispatch();
  const [updateCaption] = useUpdateCaptionMutation();
  const { run, state, waking } = useChange();
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(post.caption);
  const [tooLong, setTooLong] = useState(false);
  const [error, setError] = useState<unknown>();
  const [isAsking, setIsAsking] = useState(false);

  const isSending = state === 'sending';
  const isGone = errorData(error).code === 'not_found';
  const isChanged = cleanText(text) !== post.caption;

  const tryClose = () => {
    if (isSending) return false;
    if (isGone) {
      onGone();
      return false;
    }
    if (isChanged) setIsAsking(true);
    return !isChanged;
  };
  useImperativeHandle(ref, () => ({ tryClose }));

  const save = async () => {
    if (!isChanged) return onClose();
    setError(undefined);
    if (isTooLong(text)) {
      setTooLong(true);
      field.current?.focus();
      return;
    }

    const caption = cleanText(text);
    const result = await run(() => updateCaption({ id: post.id, caption }));
    if (!result) return;
    setError(result.error);
    if (result.error) return;
    dispatch(showCaption(post.id, caption));
    onClose();
  };

  return (
    <Dialog title={t('post.edit')} locked={isSending} onClose={() => tryClose() && onClose()}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <CaptionField
          ref={field}
          value={text}
          tooLong={tooLong}
          readOnly={state !== 'idle' || isGone}
          onChange={(value) => {
            setTooLong(false);
            setText(value);
          }}
        />
        <ChangeError error={error} failed="error.save" gone="post.unavailable" />
        {waking && <WakingMessage className="text-sm" />}
      </div>
      <footer className="flex shrink-0 justify-end border-t p-3">
        <Button disabled={state !== 'idle' || isGone} onClick={save}>
          {t('post.save')}
        </Button>
      </footer>
      {isAsking && (
        <Confirm
          question={t('post.discard')}
          action={t('action.discard')}
          locked={isSending}
          onConfirm={onClose}
          onCancel={() => setIsAsking(false)}
        />
      )}
    </Dialog>
  );
}
