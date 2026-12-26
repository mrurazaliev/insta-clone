'use client';

import { SquarePlus } from 'lucide-react';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { useOpenCreateWindow } from './create-window';

// The item of the menu: an icon, with a heading and a label while the column is open. Its name stays the same.
export function CreateMenuItem() {
  const t = useT();
  const open = useOpenCreateWindow();

  return (
    <div className="flex flex-col gap-1">
      <p className="hidden px-3 text-xs whitespace-nowrap text-muted-foreground menu-open:block">{t('create.heading')}</p>
      <button
        type="button"
        aria-label={t('create.open')}
        title={t('create.open')}
        onClick={open}
        className="flex items-center justify-center gap-4 rounded-lg p-2 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring md:justify-start md:p-3"
      >
        <SquarePlus aria-hidden className="size-6 shrink-0" />
        <span className="hidden menu-open:inline">{t('create.item')}</span>
      </button>
    </div>
  );
}

// The button of the empty feed.
export function CreateButton() {
  const t = useT();
  return <Button onClick={useOpenCreateWindow()}>{t('create.open')}</Button>;
}
