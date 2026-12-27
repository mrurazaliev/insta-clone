'use client';

import { useState } from 'react';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import type { Note } from '../api';
import { NewNote } from './new-note';
import { OpenNote } from './open-note';

type Props = {
  // `open` shows this note, or without one writes mine
  children: (open: (note: Note | null) => void) => React.ReactNode;
};

// The windows of notes. They stand above what opens them: a note can go away while somebody answers it,
// and the window with the typed words must stay (037-AC15).
export function NoteWindows({ children }: Props) {
  const [shown, setShown] = useState<{ note: Note | null } | null>(null);
  // while something is being sent the window stays
  const [isBusy, setIsBusy] = useState(false);
  const { enter, leave } = useBackGuard(() => {
    if (!isBusy) setShown(null);
    return !isBusy;
  });

  const open = (note: Note | null) => {
    enter();
    setShown({ note });
  };
  const close = () => {
    setIsBusy(false);
    setShown(null);
    void leave();
  };

  return (
    <>
      {children(open)}
      {shown &&
        (shown.note ? (
          <OpenNote note={shown.note} onBusy={setIsBusy} onNew={() => setShown({ note: null })} onClose={close} />
        ) : (
          <NewNote onBusy={setIsBusy} onClose={close} />
        ))}
    </>
  );
}
