'use client';

import { useState } from 'react';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import type { Note } from '../api';
import { NewNote } from './new-note';
import { OpenNote } from './open-note';

type Props = {
  // nothing: I have no note yet, and a press writes one
  note: Note | null;
  children: (open: () => void) => React.ReactNode;
};

// What is pressed to see a note, and the windows it opens: the note itself, and a new one.
export function NoteWindows({ note, children }: Props) {
  const [shown, setShown] = useState<'new' | 'open' | null>(null);
  // the window keeps the note it was opened with: the row may read itself again meanwhile
  const [opened, setOpened] = useState<Note | null>(null);
  // while something is being sent the window stays
  const [isBusy, setIsBusy] = useState(false);
  const { enter, leave } = useBackGuard(() => {
    if (!isBusy) setShown(null);
    return !isBusy;
  });

  const open = () => {
    enter();
    setOpened(note);
    setShown(note ? 'open' : 'new');
  };
  const close = () => {
    setIsBusy(false);
    setShown(null);
    void leave();
  };

  return (
    <>
      {children(open)}
      {shown === 'new' && <NewNote onBusy={setIsBusy} onClose={close} />}
      {shown === 'open' && opened && <OpenNote note={opened} onBusy={setIsBusy} onNew={() => setShown('new')} onClose={close} />}
    </>
  );
}
