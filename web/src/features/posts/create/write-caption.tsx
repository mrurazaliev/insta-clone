'use client';

import { useRef, useState } from 'react';
import { notPrepared } from '@/features/reels/create/use-publish-reel';
import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { isTooLong } from '@/shared/lib/text-rules';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { WakingMessage } from '@/shared/ui/waking-message';
import { WindowFooter } from '@/shared/ui/window-footer';
import { CaptionField } from '../components/caption-field';
import type { Draft, DraftAction } from './draft';
import { FileProblems } from './file-problems';
import type { usePublish } from './use-publish';

type Props = {
  draft: Draft;
  dispatch: (action: DraftAction) => void;
  publishing: ReturnType<typeof usePublish>;
  // photos are still being read: they would be missing in the post
  reading: boolean;
};

// The last step: the caption and the sending.
export function WriteCaption({ draft, dispatch, publishing, reading }: Props) {
  const t = useT();
  const { publish, cancel, clearErrors, isSending, isUnknown, waking, preparing, sentCount, error, refused } = publishing;
  const field = useRef<HTMLTextAreaElement>(null);
  const [tooLong, setTooLong] = useState(false);

  const share = () => {
    clearErrors();
    if (isTooLong(draft.caption)) {
      setTooLong(true);
      field.current?.focus();
      return;
    }
    void publish();
  };

  // while the post may exist, the repeat is the only way on
  const { code } = errorData(error);
  const canRepeat = isUnknown || code !== 'too_many_requests';
  // the server refuses only what was prepared wrong
  const isVideoWrong = code === notPrepared || code === 'video_rejected';
  const retry = (
    <Button variant="ghost" disabled={reading} onClick={share} className="text-foreground">
      {t('action.retry')}
    </Button>
  );

  const goBack = () => {
    // the message is about what was in the window before
    clearErrors();
    dispatch({ type: 'wentTo', step: 'arrange' });
  };

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <CaptionField
          ref={field}
          value={draft.caption}
          tooLong={tooLong}
          readOnly={isSending || isUnknown}
          onChange={(caption) => {
            setTooLong(false);
            dispatch({ type: 'wrote', caption });
          }}
        />
        {draft.photos.map(
          ({ id, name, video }) =>
            video?.losesSound && (
              <p key={id} role="status" className="text-center text-sm wrap-anywhere">
                {t('create.noSound', { file: name })}
              </p>
            ),
        )}
        <FileProblems problems={refused ? [refused] : []} />
        <ChangeError error={error} failed={isVideoWrong ? 'newStory.notPrepared' : 'error.send'}>
          {canRepeat && retry}
        </ChangeError>
        {/* the repeat was cancelled, but the post may exist */}
        {isUnknown && !isSending && !error && <div className="text-center">{retry}</div>}
        {waking && <WakingMessage className="text-sm" />}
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
          <p role="status" aria-live={preparing ? 'off' : 'polite'} className="ml-auto py-2 text-sm">
            {preparing ? t('create.preparing', preparing) : t('create.sending', { n: sentCount, total: draft.photos.length })}
          </p>
        </WindowFooter>
      )}
      {!isSending && !isUnknown && (
        <WindowFooter>
          <Button variant="ghost" onClick={goBack}>
            {t('create.back')}
          </Button>
          <Button disabled={reading} onClick={share}>
            {t('create.share')}
          </Button>
        </WindowFooter>
      )}
    </>
  );
}
