'use client';

import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Dialog } from '@/shared/ui/dialog';
import { Spinner } from '@/shared/ui/spinner';
import { WakingMessage } from '@/shared/ui/waking-message';
import { reasons, useReportPostMutation, type Reason } from './api';

// Why a post is reported: the choice of a reason sends it.
export function ReportWindow({ postId, onClose }: { postId: string; onClose: () => void }) {
  const t = useT();
  const [reportPost] = useReportPostMutation();
  const { run, state, waking } = useChange();
  const [failed, setFailed] = useState<{ reason: Reason; error: unknown }>();
  const [isSent, setIsSent] = useState(false);

  const send = async (reason: Reason) => {
    setFailed(undefined);
    const result = await run(() => reportPost({ postId, reason }));
    if (!result) return;
    if (result.error) setFailed({ reason, error: result.error });
    else setIsSent(true);
  };

  return (
    <Dialog title={t('report.title')} onClose={onClose} small>
      {isSent ? (
        <div className="flex flex-col gap-4 p-4 text-center">
          <p role="status">{t('report.thanks')}</p>
          <Button onClick={onClose} className="h-11">
            {t('action.close')}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col p-2">
          <p className="px-2 py-2 text-sm text-muted-foreground">{t('report.question')}</p>
          {reasons.map((reason) => (
            <button
              key={reason}
              type="button"
              // not `disabled`: the focus would be lost
              aria-disabled={state !== 'idle'}
              onClick={() => void send(reason)}
              className="flex min-h-12 items-center justify-between rounded-lg px-2 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-disabled:opacity-50"
            >
              {t(`report.${reason}`)}
              <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
            </button>
          ))}
          {state === 'sending' && <Spinner className="mx-auto my-2 size-5" />}
          {waking && <WakingMessage className="p-2 text-sm" />}
          {failed && (
            <ChangeError error={failed.error} failed="error.send" gone="post.unavailable">
              <Button onClick={() => void send(failed.reason)} className="mb-2 h-11">
                {t('action.retry')}
              </Button>
            </ChangeError>
          )}
        </div>
      )}
    </Dialog>
  );
}
