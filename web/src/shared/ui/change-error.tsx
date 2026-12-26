'use client';

import { errorData } from '@/shared/api/api-error';
import type { TextKey } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';

const texts: Record<string, TextKey | undefined> = {
  connection_lost: 'error.connectionLost',
  too_many_requests: 'error.tooManyRequests',
  comment_not_found: 'comment.gone',
  reply_awaited: 'chat.replyAwaited',
};

type Props = {
  error: unknown;
  // what to say when the server failed or was silent
  failed: TextKey;
  // what to say when the thing itself no longer exists
  gone?: TextKey;
  // a button under the text
  children?: React.ReactNode;
};

// Why something was not published, changed or deleted.
export function ChangeError({ error, failed, gone = failed, children }: Props) {
  const t = useT();
  if (!error) return null;

  const { code = '' } = errorData(error);
  return (
    <div role="alert" className="flex flex-col items-center gap-2 text-center text-sm text-danger">
      <p>{t(code === 'not_found' ? gone : (texts[code] ?? failed))}</p>
      {children}
    </div>
  );
}
