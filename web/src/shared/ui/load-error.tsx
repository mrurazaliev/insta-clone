'use client';

import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from './button';
import { Message } from './message';

export function LoadError({ onRetry }: { onRetry: () => void }) {
  const t = useT();

  return (
    <Message text={t('error.load')}>
      <Button onClick={onRetry}>{t('action.retry')}</Button>
    </Message>
  );
}
