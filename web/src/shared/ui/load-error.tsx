'use client';

import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from './button';
import { Message } from './message';

export function LoadError({ error, onRetry }: { error?: unknown; onRetry: () => void }) {
  const t = useT();

  return (
    <Message text={t(errorData(error).code === 'too_many_requests' ? 'error.tooManyRequests' : 'error.load')}>
      <Button onClick={onRetry}>{t('action.retry')}</Button>
    </Message>
  );
}
