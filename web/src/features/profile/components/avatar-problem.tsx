'use client';

import { errorData } from '@/shared/api/api-error';
import type { TextKey } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { WakingMessage } from '@/shared/ui/waking-message';
import type { AvatarChange } from '../use-avatar';

const texts: Record<string, TextKey | undefined> = {
  connection_lost: 'error.connectionLost',
  too_many_requests: 'error.tooManyRequests',
};

// Why the new avatar is not saved, or that the server is still waking up.
export function AvatarProblem({ avatar: { waking, refused, unsent, retry } }: { avatar: AvatarChange }) {
  const t = useT();

  return (
    <>
      {waking && <WakingMessage className="text-sm" />}
      {refused && (
        <p role="alert" className="text-center text-sm wrap-anywhere text-danger">
          {t(`create.${refused.reason}`, { file: refused.file })}
        </p>
      )}
      {unsent && (
        <div role="alert" className="flex flex-col items-center gap-2 text-center text-sm text-danger">
          <p>{t(texts[errorData(unsent.error).code ?? ''] ?? 'error.save')}</p>
          <Button onClick={() => void retry()}>{t('action.retry')}</Button>
        </div>
      )}
    </>
  );
}
