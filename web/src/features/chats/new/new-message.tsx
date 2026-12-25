'use client';

import { useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { PersonSearch } from './person-search';

// Whom to write to. The chat itself begins with the first message, so nothing is created here.
export function NewMessage({ onChat }: { onChat: (username: string) => void }) {
  const t = useT();
  const [picked, setPicked] = useState<string | null>(null);

  return (
    <>
      <PersonSearch picked={picked} onPick={setPicked} />
      <footer className="shrink-0 p-4">
        <Button disabled={!picked} onClick={() => picked && onChat(picked)} className="w-full">
          {t('chat.open')}
        </Button>
      </footer>
    </>
  );
}
