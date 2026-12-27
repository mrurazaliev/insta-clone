'use client';

import { Camera, Plus } from 'lucide-react';
import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { SendInstant } from './send-instant';

// The round button, its window, and the word that it was sent. `small` stands beside the Instants that wait.
export function NewInstant({ small }: { small: boolean }) {
  const Icon = small ? Plus : Camera;
  const t = useT();
  const [isOpen, setIsOpen] = useState(false);
  const [isSent, setIsSent] = useState(false);
  // while it is being sent the window stays
  const [isBusy, setIsBusy] = useState(false);
  const { enter, leave } = useBackGuard(() => {
    if (!isBusy) setIsOpen(false);
    return !isBusy;
  });

  const open = () => {
    enter();
    setIsSent(false);
    setIsOpen(true);
  };
  const close = () => {
    setIsOpen(false);
    void leave();
  };

  return (
    <>
      <span role="status" className={isSent ? 'rounded-full border bg-popover px-3 py-1 text-sm shadow-lg' : undefined}>
        {isSent && t('instant.sent')}
      </span>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t('instant.new')}
        title={t('instant.new')}
        onClick={open}
        className={cn('rounded-full border bg-popover shadow-lg', small ? 'size-11' : 'size-14')}
      >
        <Icon aria-hidden className="size-6" />
      </Button>
      {isOpen && (
        <SendInstant
          onBusy={setIsBusy}
          onClose={close}
          onSent={() => {
            setIsBusy(false);
            setIsSent(true);
            close();
          }}
        />
      )}
    </>
  );
}
