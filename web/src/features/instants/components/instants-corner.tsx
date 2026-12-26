'use client';

import { useEffect, useEffectEvent, useState } from 'react';
import { useT } from '@/shared/lib/i18n/use-t';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import { useTabHidden } from '@/shared/lib/use-tab-hidden';
import { Avatar } from '@/shared/ui/avatar';
import { useGetWaitingQuery, type Waiting } from '../api';
import { InstantViewer } from './instant-viewer';
import { NewInstant } from './new-instant';

const facesInStack = 3;

// In the lower corner of the column of chats: the Instants that wait, or only the button for a new one (037).
// It takes a place of its own after the last chat, so nothing stays under it for good.
export function InstantsCorner() {
  const t = useT();
  // if they could not be loaded, nothing is said: the list of chats says it
  const { data: authors = [], refetch } = useGetWaitingQuery();
  // the viewer keeps its own copy: what was opened leaves the stack at once
  const [opened, setOpened] = useState<Waiting[]>();
  const { enter, leave } = useBackGuard(() => {
    setOpened(undefined);
    return true;
  });

  const hidden = useTabHidden();
  const lookAgain = useEffectEvent(() => void refetch());
  useEffect(() => {
    if (hidden) return () => lookAgain();
  }, [hidden]);

  const n = authors.reduce((sum, { instants }) => sum + instants.length, 0);

  return (
    <div className="pointer-events-none sticky bottom-17 z-10 flex items-center justify-end gap-2 p-3 *:pointer-events-auto md:bottom-0">
      <NewInstant small={n > 0} />
      {n > 0 && (
        <button
          type="button"
          aria-label={t('instant.waiting', { username: authors.map(({ username }) => username).join(', '), n })}
          onClick={() => {
            enter();
            setOpened(authors);
          }}
          className="relative flex h-14 items-center rounded-full border bg-popover p-1.5 shadow-lg outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          {authors.slice(0, facesInStack).map(({ username, avatar }) => (
            <Avatar key={username} username={username} link={avatar} className="-ml-5 size-10 border-2 border-popover first:ml-0" />
          ))}
          <span
            aria-hidden
            className="absolute -top-1 -right-1 min-w-5 rounded-full bg-danger px-1 text-center text-xs leading-5 font-bold text-background"
          >
            {n}
          </span>
        </button>
      )}
      {opened && (
        <InstantViewer
          authors={opened}
          onClose={() => {
            setOpened(undefined);
            void leave();
          }}
        />
      )}
    </div>
  );
}
