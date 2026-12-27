'use client';

import { useRef, useState } from 'react';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { sendOnEnter } from '@/shared/lib/send-on-enter';
import { cleanText, isTooLong } from '@/shared/lib/text-rules';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Dialog } from '@/shared/ui/dialog';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useSendProblemMutation } from '../api';

const longest = 1000;

// One field. The text stays until the server has saved it.
export function ProblemDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [sendProblem] = useSendProblemMutation();
  const { run, state, waking } = useChange();
  const requestIds = useRef(new Map<string, string>());
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState(false);

  const text = cleanText(typed);
  const tooLong = isTooLong(typed, longest);
  const isIdle = state === 'idle';
  const maySend = !!text && !tooLong && isIdle && !saved;

  const send = async () => {
    if (!maySend) return;
    setError(undefined);
    const requestId = requestIds.current.get(text) ?? crypto.randomUUID();
    requestIds.current.set(text, requestId);

    const result = await run(() => sendProblem({ requestId, text }));
    if (!result) return;
    setError(result.error);
    if (result.error) return;
    setSaved(true);
  };

  return (
    <Dialog title={t('problem.title')} locked={!isIdle} onClose={onClose}>
      {saved ? (
        <p className="p-4">{t('problem.saved')}</p>
      ) : (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
            <textarea
              aria-label={t('problem.field')}
              placeholder={t('problem.field')}
              rows={5}
              enterKeyHint="send"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              onKeyDown={sendOnEnter}
              readOnly={!isIdle}
              aria-invalid={tooLong}
              className="min-h-28 w-full resize-none rounded-lg bg-muted px-3 py-2 text-base outline-none placeholder:text-muted-foreground read-only:opacity-60 focus-visible:ring-2 focus-visible:ring-ring"
            />
            <ChangeError error={error} failed="error.send" />
            {waking && <WakingMessage className="text-sm" />}
          </div>
          <div className="flex justify-end border-t p-3">
            <Button type="submit" className="min-h-11" disabled={!maySend}>
              {t('problem.send')}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
