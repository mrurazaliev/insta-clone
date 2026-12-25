'use client';

import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from './button';
import { Message } from './message';

type Props = { error?: unknown; onRetry: () => void; className?: string };

export function LoadError({ error, onRetry, className }: Props) {
  const t = useT();

  return (
    <Message text={t(errorData(error).code === 'too_many_requests' ? 'error.tooManyRequests' : 'error.load')} className={className}>
      <Button onClick={onRetry}>{t('action.retry')}</Button>
    </Message>
  );
}
