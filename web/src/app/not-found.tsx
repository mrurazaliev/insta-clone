'use client';

import Link from 'next/link';
import { useT } from '@/shared/lib/i18n/use-t';
import { buttonVariants } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

export default function NotFound() {
  const t = useT();

  return (
    <main>
      <Message text={t('error.notFound')}>
        <Link href="/" className={buttonVariants()}>
          {t('action.home')}
        </Link>
      </Message>
    </main>
  );
}
