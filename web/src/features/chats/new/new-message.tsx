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
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        if (picked) onChat(picked);
      }}
    >
      <PersonSearch picked={picked} onPick={setPicked} />
      <footer className="shrink-0 p-4">
        <Button type="submit" disabled={!picked} className="h-11 w-full md:h-9">
          {t('chat.open')}
        </Button>
      </footer>
    </form>
  );
}
