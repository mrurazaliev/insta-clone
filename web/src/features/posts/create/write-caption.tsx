'use client';

import { useRef, useState } from 'react';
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
  const { publish, cancel, clearErrors, isSending, isUnknown, waking, sentCount, error, refused } = publishing;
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
  const canRepeat = isUnknown || errorData(error).code !== 'too_many_requests';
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
        <FileProblems problems={refused ? [refused] : []} />
        <ChangeError error={error} failed="error.send">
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
          <p role="status" className="ml-auto py-2 text-sm">
            {t('create.sending', { n: sentCount, total: draft.photos.length })}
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
