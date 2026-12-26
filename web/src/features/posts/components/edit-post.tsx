'use client';

import { useImperativeHandle, useRef, useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { cleanText, isTooLong, maxAlt } from '@/shared/lib/text-rules';
import { useAppDispatch } from '@/shared/store/hooks';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { Dialog } from '@/shared/ui/dialog';
import { Switch } from '@/shared/ui/switch';
import { WakingMessage } from '@/shared/ui/waking-message';
import { showChange, useChangePostMutation, type Post } from '../api';
import { AltTexts, showLongAlt } from './alt-texts';
import { BesidePhoto } from './beside-photo';
import { CaptionField } from './caption-field';
import { PhotoCarousel } from './photo-carousel';
import { PostPhoto } from './post-photo';
import type { WindowHandle } from './post-windows';

type Props = {
  ref: React.Ref<WindowHandle>;
  post: Post;
  onClose: () => void;
  // the post was deleted in another tab
  onGone: () => void;
};

// The window with what the author can change in a post.
export function EditPost({ ref, post, onClose, onGone }: Props) {
  const t = useT();
  const dispatch = useAppDispatch();
  const [changePost] = useChangePostMutation();
  const { run, state, waking } = useChange();
  const field = useRef<HTMLTextAreaElement>(null);
  const texts = useRef<HTMLDetailsElement>(null);
  const [text, setText] = useState(post.caption);
  const [isAi, setIsAi] = useState(post.isAi);
  const [alts, setAlts] = useState(post.alts);
  const [tooLong, setTooLong] = useState(false);
  const [error, setError] = useState<unknown>();
  const [isAsking, setIsAsking] = useState(false);

  const isSending = state === 'sending';
  const isGone = errorData(error).code === 'not_found';
  const locked = state !== 'idle' || isGone;
  const change = { caption: cleanText(text), isAi, alts: alts.map(cleanText) };
  const isChanged = change.caption !== post.caption || isAi !== post.isAi || change.alts.some((alt, index) => alt !== post.alts[index]);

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
    if (alts.some((alt) => isTooLong(alt, maxAlt))) return showLongAlt(texts.current);

    const result = await run(() => changePost({ id: post.id, ...change }));
    if (!result) return;
    setError(result.error);
    if (!result.data) return;
    dispatch(showChange(result.data));
    onClose();
  };

  return (
    <Dialog wide title={t('post.edit')} locked={isSending} onClose={() => tryClose() && onClose()}>
      <BesidePhoto photo={<PhotoCarousel post={post} near="seen" silent />} username={post.author} avatar={post.authorAvatar}>
        <CaptionField
          ref={field}
          value={text}
          tooLong={tooLong}
          readOnly={locked}
          onChange={(value) => {
            setTooLong(false);
            setText(value);
          }}
        />
        <Switch label={t('post.ai')} hint={t('post.aiHint')} checked={isAi} disabled={locked} onChange={(event) => setIsAi(event.target.checked)} />
        {/* a Reel has no photos, so there are no texts */}
        <AltTexts
          ref={texts}
          photos={alts.map((alt, index) => ({
            key: String(index),
            picture: <PostPhoto post={post} index={index} load />,
            alt,
            isVideo: Boolean(post.videos[index]),
          }))}
          readOnly={locked}
          onChange={(index, alt) => setAlts(alts.with(index, alt))}
        />
        <ChangeError error={error} failed="error.save" gone="post.unavailable" />
        {waking && <WakingMessage className="text-sm" />}
      </BesidePhoto>
      <footer className="flex shrink-0 justify-end border-t p-3">
        <Button disabled={locked} onClick={save}>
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
