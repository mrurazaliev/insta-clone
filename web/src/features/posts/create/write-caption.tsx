'use client';

import { useRef, useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { WakingMessage } from '@/shared/ui/waking-message';
import { CaptionField } from '../components/caption-field';
import { isTooLong } from '../rules';
import type { Draft, DraftAction } from './draft';
import type { usePublish } from './use-publish';
import { WindowFooter } from './window-footer';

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
  const { publish, isSending, waking, sentCount, error } = publishing;
  const field = useRef<HTMLTextAreaElement>(null);
  const [tooLong, setTooLong] = useState(false);

  const share = () => {
    if (isTooLong(draft.caption)) {
      setTooLong(true);
      field.current?.focus();
      return;
    }
    void publish();
  };

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <CaptionField
          ref={field}
          value={draft.caption}
          tooLong={tooLong}
          readOnly={isSending}
          onChange={(caption) => {
            setTooLong(false);
            dispatch({ type: 'wrote', caption });
          }}
        />
        {error !== undefined && (
          <div role="alert" className="flex flex-col items-center gap-2 text-center text-sm text-danger">
            <p>{t(errorData(error).code === 'connection_lost' ? 'error.connectionLost' : 'error.send')}</p>
            <Button variant="ghost" onClick={share} className="text-foreground">
              {t('action.retry')}
            </Button>
          </div>
        )}
        {waking && <WakingMessage className="text-sm" />}
      </div>

      <WindowFooter>
        {isSending ? (
          <p role="status" className="py-2 text-sm">
            {t('create.sending', { n: sentCount, total: draft.photos.length })}
          </p>
        ) : (
          <>
            <Button variant="ghost" onClick={() => dispatch({ type: 'wentTo', step: 'arrange' })}>
              {t('create.back')}
            </Button>
            <Button disabled={reading} onClick={share}>
              {t('create.share')}
            </Button>
          </>
        )}
      </WindowFooter>
    </>
  );
}
