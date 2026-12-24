'use client';

import { useT } from '@/shared/lib/i18n/use-t';
import { cn } from '@/shared/lib/utils';

// Shown while useWaking says so: instead of a placeholder, above the button of a form, or in a menu.
export function WakingMessage({ className }: { className?: string }) {
  const t = useT();

  return (
    <p role="status" className={cn('text-center', className)}>
      {t('server.waking')}
    </p>
  );
}
