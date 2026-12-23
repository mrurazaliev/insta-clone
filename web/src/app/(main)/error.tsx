'use client';

import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

// Replaces only the section: the menu is in the layout above and keeps working.
export default function SectionError({ retry }: { retry: () => void }) {
  const t = useT();

  return (
    <Message text={t('error.crash')}>
      <Button onClick={() => retry()}>{t('action.retry')}</Button>
    </Message>
  );
}
