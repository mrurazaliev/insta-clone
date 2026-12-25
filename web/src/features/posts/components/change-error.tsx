'use client';

import { errorData } from '@/shared/api/api-error';
import type { TextKey } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';

const texts: Record<string, TextKey | undefined> = {
  connection_lost: 'error.connectionLost',
  too_many_requests: 'error.tooManyRequests',
  not_found: 'post.unavailable',
};

type Props = {
  error: unknown;
  // what to say when the server failed or was silent
  failed: TextKey;
  // a button under the text
  children?: React.ReactNode;
};

// Why a post was not published, changed or deleted.
export function ChangeError({ error, failed, children }: Props) {
  const t = useT();
  if (!error) return null;

  return (
    <div role="alert" className="flex flex-col items-center gap-2 text-center text-sm text-danger">
      <p>{t(texts[errorData(error).code ?? ''] ?? failed)}</p>
      {children}
    </div>
  );
}
