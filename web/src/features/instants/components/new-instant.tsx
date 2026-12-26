'use client';

import { Camera } from 'lucide-react';
import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import { Button } from '@/shared/ui/button';
import { SendInstant } from './send-instant';

// The button of the section «Messages», its window, and the word that it was sent.
export function NewInstant() {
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
      <span role="status" className="mr-auto ml-3 text-sm text-muted-foreground">
        {isSent && t('instant.sent')}
      </span>
      <Button variant="ghost" size="icon" aria-label={t('instant.new')} title={t('instant.new')} onClick={open}>
        <Camera aria-hidden className="size-6" />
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
