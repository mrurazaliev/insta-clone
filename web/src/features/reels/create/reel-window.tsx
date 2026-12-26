'use client';

import { Clapperboard } from 'lucide-react';
import { useImperativeHandle, useRef, useState } from 'react';
import type { Post } from '@/features/posts/api';
import { CaptionField } from '@/features/posts/components/caption-field';
import { videoTypes } from '@/features/stories/create/read-file';
import { errorData } from '@/shared/api/api-error';
import type { TextKey } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';
import { isTooLong } from '@/shared/lib/text-rules';
import { useFileDrop } from '@/shared/lib/use-file-drop';
import { useLeaveWarning } from '@/shared/lib/use-leave-warning';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { Dialog } from '@/shared/ui/dialog';
import { FilesButton } from '@/shared/ui/files-button';
import { Switch } from '@/shared/ui/switch';
import { WakingMessage } from '@/shared/ui/waking-message';
import { WindowFooter } from '@/shared/ui/window-footer';
import { notPrepared, usePublishReel } from './use-publish-reel';
import { useReelDraft } from './use-reel-draft';

// `tryClose` says whether the window may close now, and asks the person when something would be lost
export type ReelWindowHandle = { tryClose: () => boolean };
type Props = { ref: React.Ref<ReelWindowHandle>; onClose: () => void; onPublished: (reel?: Post) => void };

// Why a video does not suit. The server looks at the prepared video and not at the chosen file, so its other reasons
// say nothing to the author.
const reasons: Record<string, TextKey | undefined> = {
  type: 'newReel.type',
  horizontal: 'newReel.horizontal',
  noVideo: 'newReel.noVideo',
  videoWeight: 'newStory.videoWeight',
  videoLength: 'newStory.videoLength',
};
const refusals: Record<string, TextKey | undefined> = { length: 'newStory.videoLength', horizontal: 'newReel.horizontal' };

const isRefused = (code?: string) => code === 'photo_rejected' || code === 'video_rejected';

// The window of a new Reel: one upright video with its cover, the sound and the caption.
export function ReelWindow({ ref, onClose, onPublished }: Props) {
  const t = useT();
  const draft = useReelDraft();
  const { chosen, cover, coverAt, moveCover, isDrawing, withSound, setWithSound, caption, setCaption, isAi, setIsAi, several, addFiles, reading } =
    draft;
  const { publish, cancel, clearError, isSending, isUnknown, waking, percent, error } = usePublishReel(draft, onPublished);
  const [isAsking, setIsAsking] = useState(false);
  const [tooLong, setTooLong] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const hasContent = chosen !== undefined;
  // the Reel may exist, so what is in the window cannot be changed any more
  const locked = isSending || isUnknown;

  const { code, reason } = errorData(error);
  const refused = isRefused(code);
  const problem = refused
    ? t(refusals[reason ?? ''] ?? 'newStory.broken', { file: chosen!.file.name })
    : draft.problem && !error && !locked && t(reasons[draft.problem.reason] ?? 'newStory.broken', { file: draft.problem.file });
  // while the Reel may exist, the repeat is the only way on
  const canRepeat = isUnknown || code !== 'too_many_requests';

  const tryClose = () => {
    if (isSending) return false;
    if (hasContent) setIsAsking(true);
    return !hasContent;
  };
  useImperativeHandle(ref, () => ({ tryClose }));

  useLeaveWarning(hasContent);

  const choose = (files: File[]) => {
    if (locked || files.length === 0) return;
    // the message is about what was in the window before
    clearError();
    void addFiles(files);
  };
  useFileDrop(choose);

  const share = () => {
    if (isTooLong(caption)) {
      setTooLong(true);
      field.current?.focus();
      return;
    }
    void publish();
  };

  const retry = (
    <Button variant="ghost" onClick={share} className="text-foreground">
      {t('action.retry')}
    </Button>
  );

  return (
    <Dialog title={t('newReel.title')} locked={isSending} onClose={() => tryClose() && onClose()}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        {problem && (
          <p role="alert" className="text-center text-sm wrap-anywhere text-danger">
            {problem}
          </p>
        )}
        {several && !locked && (
          <p role="status" className="text-center text-sm">
            {t('newReel.oneFile')}
          </p>
        )}
        <ChangeError error={refused ? undefined : error} failed={code === notPrepared ? 'newStory.notPrepared' : 'error.send'}>
          {canRepeat && retry}
        </ChangeError>
        {/* the repeat was cancelled, but the Reel may exist */}
        {isUnknown && !isSending && !error && <div className="text-center">{retry}</div>}
        {chosen?.losesSound && (
          <p role="status" className="text-center text-sm">
            {t('newReel.noSound')}
          </p>
        )}
        {waking && <WakingMessage className="text-sm" />}

        {chosen && cover ? (
          <>
            <div className="flex shrink-0 justify-center gap-4">
              {/* a playing video would slow the preparing down */}
              {!locked && (
                <video
                  src={chosen.url}
                  aria-label={chosen.file.name}
                  autoPlay
                  muted
                  loop
                  playsInline
                  className="aspect-[9/16] h-[34dvh] rounded-lg bg-black object-contain"
                />
              )}
              {/* eslint-disable-next-line @next/next/no-img-element -- a frame of a file of this device */}
              <img
                src={cover.url}
                alt={t('newReel.cover')}
                aria-busy={isDrawing}
                className="aspect-[9/16] h-[34dvh] rounded-lg bg-black object-contain"
              />
            </div>
            {!locked && (
              <>
                <label className="flex items-center gap-3 text-sm">
                  {t('newReel.cover')}
                  <input
                    type="range"
                    min={0}
                    max={Math.floor(chosen.length * 10) / 10}
                    step={0.1}
                    value={coverAt}
                    aria-valuetext={t('newReel.second', { n: coverAt })}
                    onChange={(event) => void moveCover(Number(event.target.value))}
                    className="min-w-0 flex-1 accent-primary"
                  />
                </label>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {chosen.hasSound && !chosen.losesSound && (
                    <label className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={withSound}
                        onChange={(event) => setWithSound(event.target.checked)}
                        className="size-4 accent-primary"
                      />
                      {t('newReel.sound')}
                    </label>
                  )}
                  <FilesButton accept={videoTypes} variant="ghost" onFiles={choose} reading={reading} className="ml-auto">
                    {t('newReel.another')}
                  </FilesButton>
                </div>
              </>
            )}
            <CaptionField
              ref={field}
              rows={3}
              value={caption}
              tooLong={tooLong}
              readOnly={locked}
              onChange={(text) => {
                setTooLong(false);
                setCaption(text);
              }}
            />
            <Switch label={t('post.ai')} hint={t('post.aiHint')} checked={isAi} disabled={locked} onChange={(event) => setIsAi(event.target.checked)} />
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
            <Clapperboard aria-hidden className="size-16 stroke-1" />
            <p className="text-lg">{t('newReel.drop')}</p>
            <FilesButton accept={videoTypes} onFiles={choose} reading={reading}>
              {t('create.select')}
            </FilesButton>
          </div>
        )}
      </div>

      {isSending && (
        <WindowFooter>
          {/* not in the place of «Share»: a double click would cancel at once */}
          {cancel && (
            <Button variant="ghost" onClick={cancel}>
              {t('action.cancel')}
            </Button>
          )}
          {/* a screen reader does not read every percent aloud */}
          <p role="status" aria-live={percent === undefined ? 'polite' : 'off'} className="ml-auto py-2 text-sm">
            {percent === undefined ? t('newStory.sending') : t('newStory.preparing', { n: percent })}
          </p>
        </WindowFooter>
      )}
      {chosen && !locked && (
        <WindowFooter>
          <Button className="ml-auto" disabled={reading || isDrawing} onClick={share}>
            {t('create.share')}
          </Button>
        </WindowFooter>
      )}

      {isAsking && (
        <Confirm question={t('post.discard')} action={t('action.discard')} onConfirm={onClose} onCancel={() => setIsAsking(false)} />
      )}
    </Dialog>
  );
}
